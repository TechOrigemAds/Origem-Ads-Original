/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");

const envCandidates = [
  path.join(process.cwd(), ".env.local"),
  path.join(process.cwd(), "..", "supabase", ".env.local"),
  path.join(__dirname, "..", ".env.local"),
  path.join(__dirname, "..", "..", "supabase", ".env.local"),
];

const loadedEnvPath = envCandidates.find((candidate) => fs.existsSync(candidate));

if (loadedEnvPath) {
  dotenv.config({ path: loadedEnvPath });
} else {
  console.warn("WARN: .env.local not found in expected locations.");
}

const APP_URL = process.env.SMOKE_APP_URL || "http://localhost:3000";
const TENANT_ID = "11111111-1111-1111-1111-111111111111";
const AD_ID = "33333333-3333-3333-3333-333333333333";
const TRACKING_LINK_ID = "44444444-4444-4444-4444-444444444444";
const ADMIN_EMAIL = process.env.CONTROL_ROOM_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.CONTROL_ROOM_ADMIN_PASSWORD;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function requireEnv(name, value) {
  if (!value || !String(value).trim()) {
    throw new Error(`Missing env var: ${name}`);
  }
}

function nowIso() {
  return new Date().toISOString();
}

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function seedBaseData(admin) {
  const now = nowIso();

  const adPayload = {
    id: AD_ID,
    tenant_id: TENANT_ID,
    name: "Smoke Ad Radar",
    destination_url: "https://example.com/smoke",
    ad_spend: 50,
    platform: "meta",
    created_at: now,
  };

  const trackingPayload = {
    id: TRACKING_LINK_ID,
    tenant_id: TENANT_ID,
    name: "Smoke Tracking Link",
    slug: "smoke-radar-link",
    destination_type: "url",
    destination_url: "https://example.com/smoke",
    ad_id: AD_ID,
    active: true,
    ref_code: "smokeradar001",
    channel: "meta",
    created_at: now,
    updated_at: now,
  };

  const adResult = await admin
    .from("ads")
    .upsert(adPayload, { onConflict: "id" })
    .select("id, tenant_id, name")
    .single();

  if (adResult.error) {
    throw new Error(`seed ads failed: ${adResult.error.message}`);
  }

  const linkResult = await admin
    .from("tracking_links")
    .upsert(trackingPayload, { onConflict: "id" })
    .select("id, tenant_id, ad_id, slug, ref_code")
    .single();

  if (linkResult.error) {
    throw new Error(`seed tracking_links failed: ${linkResult.error.message}`);
  }

  return {
    ad: adResult.data,
    trackingLink: linkResult.data,
  };
}

function extractTrackingIdFromLocation(location) {
  try {
    const url = new URL(location);
    const trackingId = url.searchParams.get("tracking_id");
    return trackingId && trackingId.trim() ? trackingId.trim() : null;
  } catch {
    return null;
  }
}

async function run() {
  requireEnv("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL", SUPABASE_URL);
  requireEnv(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ANON_KEY
  );
  requireEnv("SUPABASE_SERVICE_ROLE_KEY", SERVICE_ROLE_KEY);
  requireEnv("CONTROL_ROOM_ADMIN_EMAIL", ADMIN_EMAIL);
  requireEnv("CONTROL_ROOM_ADMIN_PASSWORD", ADMIN_PASSWORD);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const anon = createClient(SUPABASE_URL, ANON_KEY);

  const seed = await seedBaseData(admin);

  const login = await anon.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });

  if (login.error || !login.data.session?.access_token) {
    throw new Error(`auth login failed: ${login.error?.message || "missing session token"}`);
  }

  const bearer = login.data.session.access_token;

  console.log("STEP track");
  const trackResponse = await fetchWithTimeout(
    `${APP_URL}/api/track/${AD_ID}?utm_source=smoke&utm_campaign=spine`,
    {
      method: "GET",
      redirect: "manual",
    },
    20000
  );

  const redirectLocation = trackResponse.headers.get("location");
  const trackingId = extractTrackingIdFromLocation(redirectLocation || "");

  if (!trackingId) {
    throw new Error(
      `track failed: expected tracking_id in redirect location, got ${redirectLocation || "null"}`
    );
  }

  const sessionLookup = await admin
    .from("tracking_sessions")
    .select("id, tenant_id, ad_id, tracking_id, created_at")
    .eq("tenant_id", TENANT_ID)
    .eq("ad_id", AD_ID)
    .eq("tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionLookup.error || !sessionLookup.data) {
    throw new Error(
      `tracking_sessions lookup failed: ${sessionLookup.error?.message || "not found"}`
    );
  }

  const clickLookup = await admin
    .from("click_events")
    .select("id, tenant_id, tracking_link_id, ad_id, created_at, metadata")
    .eq("tenant_id", TENANT_ID)
    .eq("tracking_link_id", TRACKING_LINK_ID)
    .eq("ad_id", AD_ID)
    .eq("metadata->>tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (clickLookup.error || !clickLookup.data) {
    throw new Error(`click_events lookup failed: ${clickLookup.error?.message || "not found"}`);
  }

  const uniqueExternalId = `smoke-${trackingId}`;

  console.log("STEP sale");
  const saleResponse = await fetchWithTimeout(
    `${APP_URL}/api/sale`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${bearer}`,
      },
      body: JSON.stringify({
        tracking_id: trackingId,
        ad_id: AD_ID,
        revenue: 123.45,
        unique_external_id: uniqueExternalId,
        outcome_source: "smoke_test",
      }),
    },
    30000
  );

  const salePayload = await parseJsonSafe(saleResponse);

  if (!saleResponse.ok) {
    throw new Error(`sale API failed: ${saleResponse.status} ${JSON.stringify(salePayload)}`);
  }

  const orderLookup = await admin
    .from("orders")
    .select("id, tenant_id, order_id, revenue, created_at")
    .eq("tenant_id", TENANT_ID)
    .in("order_id", [uniqueExternalId, `trk:${trackingId}`])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (orderLookup.error || !orderLookup.data) {
    throw new Error(`orders lookup failed: ${orderLookup.error?.message || "not found"}`);
  }

  console.log("STEP attribution");
  const attributionResponse = await fetchWithTimeout(
    `${APP_URL}/api/cron/attribution?tenant_id=${TENANT_ID}&limit=1000`,
    { method: "GET" },
    45000
  );

  const attributionRunPayload = await parseJsonSafe(attributionResponse);

  if (!attributionResponse.ok) {
    throw new Error(
      `attribution cron failed: ${attributionResponse.status} ${JSON.stringify(
        attributionRunPayload
      )}`
    );
  }

  const attributionLookup = await admin
    .from("attribution_results")
    .select(
      "id, tenant_id, order_id, click_id, external_ad_id, attributed_revenue, engine_type, created_at"
    )
    .eq("tenant_id", TENANT_ID)
    .eq("order_id", orderLookup.data.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (attributionLookup.error || !attributionLookup.data) {
    throw new Error(
      `attribution_results lookup failed: ${attributionLookup.error?.message || "not found"}`
    );
  }

  console.log("STEP radar");
  const radarResponse = await fetchWithTimeout(
    `${APP_URL}/api/radar`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${bearer}`,
      },
    },
    30000
  );

  const radarPayload = await parseJsonSafe(radarResponse);

  if (!radarResponse.ok) {
    throw new Error(`radar API failed: ${radarResponse.status} ${JSON.stringify(radarPayload)}`);
  }

  const radarRows = Array.isArray(radarPayload?.radar) ? radarPayload.radar : [];

  const radarMatch = radarRows.find((row) => {
    const id =
      row?.external_ad_id ??
      row?.ad_id ??
      row?.ad_account_id ??
      row?.account_ref ??
      null;

    return String(id || "").toLowerCase() === AD_ID.toLowerCase();
  });

  console.log("STEP dashboard");
  const dashboardRadarPage = await fetchWithTimeout(
    `${APP_URL}/dashboard/radar`,
    { method: "GET" },
    30000
  );

  const dashboardRadarHtml = await dashboardRadarPage.text();

  const dashboardConsumptionHint = fs
    .readFileSync(path.join(process.cwd(), "app/dashboard/radar/page.tsx"), "utf8")
    .includes('fetch("/api/radar"');

  const evidence = {
    executed_at: nowIso(),
    app_url: APP_URL,
    loaded_env_path: loadedEnvPath || null,
    tenant_id: TENANT_ID,
    ad_id: AD_ID,
    seed,
    track: {
      status: trackResponse.status,
      redirect_location: redirectLocation,
      tracking_id: trackingId,
    },
    tracking_session: sessionLookup.data,
    click_event: clickLookup.data,
    sale_api: {
      status: saleResponse.status,
      payload: salePayload,
      unique_external_id: uniqueExternalId,
    },
    order: orderLookup.data,
    attribution_runner: {
      status: attributionResponse.status,
      payload: attributionRunPayload,
    },
    attribution_result: attributionLookup.data,
    radar_api: {
      status: radarResponse.status,
      has_matching_ad: Boolean(radarMatch),
      radar_rows_count: radarRows.length,
      sample_match: radarMatch || null,
    },
    dashboard_radar: {
      status: dashboardRadarPage.status,
      contains_title_hint: dashboardRadarHtml.includes("Radar de decisao"),
      consumes_api_radar_in_source: dashboardConsumptionHint,
    },
  };

  console.log(JSON.stringify(evidence, null, 2));
}

run().catch((error) => {
  console.error(`SMOKE_TEST_ERROR: ${error.message}`);
  process.exit(1);
});