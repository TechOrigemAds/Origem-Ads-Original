const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");
const { randomUUID } = require("crypto");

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

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CRON_SECRET =
  process.env.CRON_SECRET ||
  process.env.VERCEL_CRON_SECRET ||
  process.env.CONTROL_ROOM_SECRET ||
  "";
const SMOKE_MODE = (process.env.SMOKE_MODE || "local").toLowerCase();
const SMOKE_TRACK_VERSION = "with_vercel_bypass_debug_v1";
const VERCEL_AUTOMATION_BYPASS_SECRET = (
  process.env.VERCEL_AUTOMATION_BYPASS_SECRET || ""
).trim();
const BYPASS_HEADER_EXPECTED = Boolean(VERCEL_AUTOMATION_BYPASS_SECRET);

function assertRequiredEnv() {
  const required = [
    {
      label: "NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL",
      value: SUPABASE_URL,
    },
    {
      label: "NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      value: ANON_KEY,
    },
    {
      label: "SUPABASE_SERVICE_ROLE_KEY",
      value: SERVICE_ROLE_KEY,
    },
  ];

  const missing = required
    .filter((item) => !item.value || !String(item.value).trim())
    .map((item) => item.label);

  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(", ")}`);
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
    const mergedHeaders = new Headers();
    if (VERCEL_AUTOMATION_BYPASS_SECRET) {
      mergedHeaders.set("x-vercel-protection-bypass", VERCEL_AUTOMATION_BYPASS_SECRET);
    }

    if (options.headers) {
      const optionHeaders = new Headers(options.headers);
      optionHeaders.forEach((value, key) => mergedHeaders.set(key, value));
    }

    return await fetch(url, {
      ...options,
      headers: mergedHeaders,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function logGateHeader(title) {
  console.log(`\n=== ${title} ===`);
}

function buildCheck(name, ok, details = null) {
  return {
    name,
    ok,
    details,
  };
}

function fail(message, context = null) {
  const suffix = context ? ` | context=${JSON.stringify(context)}` : "";
  throw new Error(`${message}${suffix}`);
}

function createSmokeCredentials() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    email: `smoke.spine.${suffix}@origemads.local`,
    password: `Tmp!${Date.now()}Aa`,
  };
}

async function ensureTenantForUser(admin, userId, email) {
  const existingTenant = await admin
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();

  if (existingTenant.error) {
    throw new Error(`resolve tenant failed: ${existingTenant.error.message}`);
  }

  if (existingTenant.data?.id) {
    return existingTenant.data.id;
  }

  const tenantId = randomUUID();
  const createdAt = nowIso();

  const insertTenant = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Tracking Spine",
    email,
    owner_id: userId,
    created_at: createdAt,
  });

  if (insertTenant.error) {
    throw new Error(`create tenant failed: ${insertTenant.error.message}`);
  }

  return tenantId;
}

async function bindUserToTenant(admin, params) {
  const { userId, tenantId, email } = params;
  const timestamp = nowIso();

  const profile = await admin.from("users_profile").upsert(
    {
      user_id: userId,
      email,
      full_name: "Smoke Spine User",
      tenant_id: tenantId,
      created_at: timestamp,
      updated_at: timestamp,
    },
    { onConflict: "user_id" }
  );

  if (profile.error) {
    throw new Error(`users_profile upsert failed: ${profile.error.message}`);
  }

  const member = await admin.from("tenant_members").upsert(
    {
      tenant_id: tenantId,
      user_id: userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );

  if (member.error) {
    throw new Error(`tenant_members upsert failed: ${member.error.message}`);
  }
}

async function createSmokeActor(admin, anon) {
  const credentials = createSmokeCredentials();

  const createdUser = await admin.auth.admin.createUser({
    email: credentials.email,
    password: credentials.password,
    email_confirm: true,
  });

  if (createdUser.error || !createdUser.data.user?.id) {
    throw new Error(`create smoke user failed: ${createdUser.error?.message || "missing user id"}`);
  }

  const userId = createdUser.data.user.id;
  const tenantId = await ensureTenantForUser(admin, userId, credentials.email);
  await bindUserToTenant(admin, { userId, tenantId, email: credentials.email });

  const login = await anon.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (login.error || !login.data.session?.access_token) {
    throw new Error(`smoke auth login failed: ${login.error?.message || "missing session token"}`);
  }

  return {
    tenantId,
    userId,
    email: credentials.email,
    bearer: login.data.session.access_token,
  };
}

async function seedBaseData(admin, tenantId) {
  const now = nowIso();
  const adId = randomUUID();
  const trackingLinkId = randomUUID();
  const slug = `smoke-radar-${Date.now().toString(36)}`;
  const refCode = `smk${Date.now().toString(36).slice(-9)}`;

  const adPayload = {
    id: adId,
    tenant_id: tenantId,
    name: "Smoke Ad Radar",
    destination_url: "https://example.com/smoke",
    ad_spend: 50,
    platform: "meta",
    created_at: now,
  };

  const trackingPayload = {
    id: trackingLinkId,
    tenant_id: tenantId,
    name: "Smoke Tracking Link",
    slug,
    destination_type: "url",
    destination_url: "https://example.com/smoke",
    ad_id: adId,
    active: true,
    ref_code: refCode,
    link_code: refCode,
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
    tenantId,
    adId,
    trackingLinkId,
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

function truncateText(value, maxChars = 300) {
  if (!value) return null;
  const normalized = String(value).replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.length <= maxChars ? normalized : `${normalized.slice(0, maxChars)}...`;
}

async function run() {
  assertRequiredEnv();
  console.log(`SMOKE_TRACK_VERSION=${SMOKE_TRACK_VERSION}`);
  console.log(`SMOKE_MODE=${SMOKE_MODE}`);
  console.log(
    `VERCEL_AUTOMATION_BYPASS_SECRET_PRESENT=${BYPASS_HEADER_EXPECTED ? "yes" : "no"}`
  );
  console.log(
    `BYPASS_HEADER_ACTIVE_IN_FETCH_WITH_TIMEOUT=${BYPASS_HEADER_EXPECTED ? "yes" : "no"}`
  );

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const anon = createClient(SUPABASE_URL, ANON_KEY);
  const smokeActor = await createSmokeActor(admin, anon);
  const seed = await seedBaseData(admin, smokeActor.tenantId);

  const bearer = smokeActor.bearer;
  const cronHeaders = {};
  if (CRON_SECRET && String(CRON_SECRET).trim()) {
    cronHeaders.Authorization = `Bearer ${String(CRON_SECRET).trim()}`;
  } else if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Missing cron auth secret in production. Set CRON_SECRET, VERCEL_CRON_SECRET, or CONTROL_ROOM_SECRET."
    );
  }
  const checks = [];

  logGateHeader("STEP track");
  const trackUrl = `${APP_URL}/api/track/${seed.adId}?utm_source=smoke&utm_campaign=spine`;
  const trackResponse = await fetchWithTimeout(
    trackUrl,
    {
      method: "GET",
      redirect: "manual",
    },
    20000
  );

  const redirectLocation = trackResponse.headers.get("location");
  const trackingId = extractTrackingIdFromLocation(redirectLocation || "");

  if (!trackingId) {
    const contentType = trackResponse.headers.get("content-type");
    const bodyPreview = truncateText(await trackResponse.text(), 300);
    const protectionHint =
      /access denied|forbidden|cloudflare|captcha|verify you are human|just a moment|security check|attention required|vercel/i.test(
        `${contentType || ""} ${bodyPreview || ""}`
      ) || false;
    const authRequiredHtmlHint =
      trackResponse.status === 401 &&
      Boolean(contentType && contentType.toLowerCase().includes("text/html")) &&
      /authentication required|requires vercel authentication|deployment protection/i.test(
        bodyPreview || ""
      );
    const statusHint = [401, 403, 404, 500].includes(trackResponse.status)
      ? `status_${trackResponse.status}`
      : null;

    if (SMOKE_MODE !== "local" && authRequiredHtmlHint) {
      fail(
        "preview/homolog blocked by Vercel Deployment Protection: missing or invalid VERCEL_AUTOMATION_BYPASS_SECRET",
        {
          bypass_header_expected: BYPASS_HEADER_EXPECTED,
          track_url: trackUrl,
          smoke_mode: SMOKE_MODE,
          status: trackResponse.status,
          content_type: contentType || null,
          body_preview_300: bodyPreview,
          location_header: redirectLocation || null,
        }
      );
    }

    fail("track failed: expected tracking_id in redirect location", {
      bypass_header_expected: BYPASS_HEADER_EXPECTED,
      track_url: trackUrl,
      ad_id: seed.adId,
      seed_tracking_link_id: seed.trackingLinkId,
      smoke_mode: SMOKE_MODE,
      status: trackResponse.status,
      response_url: trackResponse.url || null,
      redirected_flag: trackResponse.redirected,
      location_header: redirectLocation || null,
      content_type: contentType || null,
      body_preview_300: bodyPreview,
      has_html_body: Boolean(contentType && contentType.toLowerCase().includes("text/html")),
      protection_or_waf_hint: protectionHint,
      http_status_hint: statusHint,
      redirect_intermediate_detectable:
        trackResponse.redirected || Boolean(redirectLocation),
    });
  }

  const sessionLookup = await admin
    .from("tracking_sessions")
    .select("id, tenant_id, ad_id, tracking_id, created_at")
    .eq("tenant_id", seed.tenantId)
    .eq("ad_id", seed.adId)
    .eq("tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionLookup.error || !sessionLookup.data) {
    throw new Error(
      `tracking_sessions lookup failed: ${sessionLookup.error?.message || "not found"}`
    );
  }
  checks.push(
    buildCheck("tracking_session_persisted", true, {
      tracking_session_id: sessionLookup.data.id,
    })
  );

  const clickLookup = await admin
    .from("click_events")
    .select("id, tenant_id, tracking_link_id, ad_id, created_at, metadata")
    .eq("tenant_id", seed.tenantId)
    .eq("tracking_link_id", seed.trackingLinkId)
    .eq("ad_id", seed.adId)
    .eq("metadata->>tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (clickLookup.error || !clickLookup.data) {
    throw new Error(`click_events lookup failed: ${clickLookup.error?.message || "not found"}`);
  }
  checks.push(
    buildCheck("click_event_persisted", true, {
      click_event_id: clickLookup.data.id,
    })
  );

  const uniqueExternalId = `smoke-${trackingId}`;

  logGateHeader("STEP sale");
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
        ad_id: seed.adId,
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
    .select("id, tenant_id, order_id, external_order_id, revenue, created_at")
    .eq("tenant_id", seed.tenantId)
    .in("order_id", [uniqueExternalId, `trk:${trackingId}`])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (orderLookup.error || !orderLookup.data) {
    throw new Error(`orders lookup failed: ${orderLookup.error?.message || "not found"}`);
  }

  const expectedExternalOrderId = `trk:${trackingId}`;
  if (orderLookup.data.external_order_id !== expectedExternalOrderId) {
    fail("contract_violation_external_order_id", {
      expected_external_order_id: expectedExternalOrderId,
      actual_external_order_id: orderLookup.data.external_order_id ?? null,
      order_id: orderLookup.data.id,
    });
  }
  checks.push(
    buildCheck("contract_external_order_id_trk", true, {
      external_order_id: orderLookup.data.external_order_id,
    })
  );

  logGateHeader("STEP attribution");
  const attributionResponse = await fetchWithTimeout(
    `${APP_URL}/api/cron/attribution?tenant_id=${seed.tenantId}&limit=1000`,
    {
      method: "GET",
      headers: cronHeaders,
    },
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
      "id, tenant_id, order_id, tracking_id, click_id, external_ad_id, attributed_revenue, engine_type, created_at"
    )
    .eq("tenant_id", seed.tenantId)
    .eq("order_id", orderLookup.data.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (attributionLookup.error || !attributionLookup.data) {
    throw new Error(
      `attribution_results lookup failed: ${attributionLookup.error?.message || "not found"}`
    );
  }
  checks.push(
    buildCheck("attribution_result_persisted", true, {
      attribution_result_id: attributionLookup.data.id,
    })
  );

  const attributionTrackingId = attributionLookup.data.tracking_id
    ? String(attributionLookup.data.tracking_id).trim()
    : null;

  if (!attributionTrackingId || attributionTrackingId !== trackingId) {
    fail("contract_violation_attribution_tracking_id_missing_or_mismatch", {
      expected_tracking_id: trackingId,
      actual_tracking_id: attributionTrackingId,
      attribution_result_id: attributionLookup.data.id,
      order_id: attributionLookup.data.order_id,
      tenant_id: attributionLookup.data.tenant_id,
    });
  }

  checks.push(
    buildCheck("attribution_tracking_id_filled", true, {
      attribution_result_id: attributionLookup.data.id,
      expected_tracking_id: trackingId,
      actual_tracking_id: attributionTrackingId,
    })
  );

  const nullTrackingRoundLookup = await admin
    .from("attribution_results")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", seed.tenantId)
    .eq("order_id", orderLookup.data.id)
    .is("tracking_id", null);

  if (nullTrackingRoundLookup.error) {
    fail("contract_violation_manual_backfill_still_needed", {
      expected_tracking_id: trackingId,
      order_id: orderLookup.data.id,
      tenant_id: seed.tenantId,
      query_error: nullTrackingRoundLookup.error.message,
    });
  }

  if ((nullTrackingRoundLookup.count ?? 0) > 0) {
    fail("contract_violation_manual_backfill_still_needed", {
      expected_tracking_id: trackingId,
      order_id: orderLookup.data.id,
      tenant_id: seed.tenantId,
      null_tracking_rows_for_round: nullTrackingRoundLookup.count,
    });
  }

  logGateHeader("STEP blocked-track-contract");
  const botWindowStart = nowIso();
  const blockedSessionsBefore = await admin
    .from("tracking_sessions")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", seed.tenantId)
    .eq("ad_id", seed.adId)
    .gte("created_at", botWindowStart);

  const blockedClicksBefore = await admin
    .from("click_events")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", seed.tenantId)
    .eq("ad_id", seed.adId)
    .gte("created_at", botWindowStart);

  if (blockedSessionsBefore.error) {
    fail("blocked_track_pre_sessions_count_failed", {
      error: blockedSessionsBefore.error.message,
    });
  }

  if (blockedClicksBefore.error) {
    fail("blocked_track_pre_clicks_count_failed", {
      error: blockedClicksBefore.error.message,
    });
  }

  const blockedTrackResponse = await fetchWithTimeout(
    `${APP_URL}/api/track/${seed.adId}?utm_source=smoke&utm_campaign=blocked`,
    {
      method: "GET",
      redirect: "manual",
      headers: {
        "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)",
      },
    },
    20000
  );

  const blockedSessionsAfter = await admin
    .from("tracking_sessions")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", seed.tenantId)
    .eq("ad_id", seed.adId)
    .gte("created_at", botWindowStart);

  const blockedClicksAfter = await admin
    .from("click_events")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", seed.tenantId)
    .eq("ad_id", seed.adId)
    .gte("created_at", botWindowStart);

  if (blockedSessionsAfter.error) {
    fail("blocked_track_post_sessions_count_failed", {
      error: blockedSessionsAfter.error.message,
    });
  }

  if (blockedClicksAfter.error) {
    fail("blocked_track_post_clicks_count_failed", {
      error: blockedClicksAfter.error.message,
    });
  }

  const blockedSessionDelta =
    (blockedSessionsAfter.count ?? 0) - (blockedSessionsBefore.count ?? 0);
  const blockedClickDelta =
    (blockedClicksAfter.count ?? 0) - (blockedClicksBefore.count ?? 0);

  if (blockedSessionDelta !== 0 || blockedClickDelta !== 0) {
    fail("contract_violation_blocked_track_orphan_write", {
      blocked_track_status: blockedTrackResponse.status,
      blocked_session_delta: blockedSessionDelta,
      blocked_click_delta: blockedClickDelta,
    });
  }

  checks.push(
    buildCheck("contract_blocked_track_no_orphan_writes", true, {
      blocked_track_status: blockedTrackResponse.status,
      blocked_session_delta: blockedSessionDelta,
      blocked_click_delta: blockedClickDelta,
    })
  );

  logGateHeader("STEP radar");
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
  const radarSource = typeof radarPayload?.radar_source === "string" ? radarPayload.radar_source : null;
  const radarWarning =
    typeof radarPayload?.radar_warning === "string" ? radarPayload.radar_warning : null;

  const radarMatch = radarRows.find((row) => {
    const id =
      row?.external_ad_id ??
      row?.ad_id ??
      row?.ad_account_id ??
      row?.account_ref ??
      null;

    return String(id || "").toLowerCase() === seed.adId.toLowerCase();
  });

  const overviewResponse = await fetchWithTimeout(
    `${APP_URL}/api/dashboard/overview`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${bearer}`,
      },
    },
    30000
  );

  const overviewPayload = await parseJsonSafe(overviewResponse);
  const overviewTotalAds = Number(overviewPayload?.summary?.total_ads ?? 0);

  if (overviewResponse.ok && overviewTotalAds > 0 && radarRows.length === 0) {
    fail("contract_violation_radar_empty_with_serving_data", {
      overview_total_ads: overviewTotalAds,
      radar_rows_count: radarRows.length,
      radar_source: radarSource,
      radar_warning: radarWarning,
    });
  }

  if (radarRows.length === 0 && !radarWarning) {
    fail("contract_violation_radar_empty_silent", {
      overview_total_ads: overviewTotalAds,
      radar_source: radarSource,
    });
  }

  checks.push(
    buildCheck("contract_radar_not_silent_when_serving_has_data", true, {
      radar_rows_count: radarRows.length,
      radar_source: radarSource,
      radar_warning: radarWarning,
      overview_total_ads: overviewTotalAds,
    })
  );

  logGateHeader("STEP dashboard");
  const dashboardRadarPage = await fetchWithTimeout(
    `${APP_URL}/dashboard/radar`,
    { method: "GET", redirect: "manual" },
    30000
  );

  const dashboardRadarHtml = await dashboardRadarPage.text();
  const dashboardRadarLocation = dashboardRadarPage.headers.get("location") || "";
  const redirectStatuses = new Set([301, 302, 303, 307, 308]);

  const isRedirectToDashboard =
    redirectStatuses.has(dashboardRadarPage.status) &&
    dashboardRadarLocation.includes("/dashboard") &&
    !dashboardRadarLocation.includes("/dashboard/radar");

  const isRedirectToLogin =
    redirectStatuses.has(dashboardRadarPage.status) &&
    dashboardRadarLocation.includes("/login?next=") &&
    (
      dashboardRadarLocation.includes("%2Fdashboard%2Fradar") ||
      dashboardRadarLocation.includes("%2Fdashboard")
    );

  const isLegacyRadarPage =
    dashboardRadarPage.status === 200 &&
    /sua leitura|montando sua leitura|coleta pausada|próximo passo|proximo passo/i.test(
      dashboardRadarHtml
    );

  if (!isRedirectToDashboard && !isRedirectToLogin && !isLegacyRadarPage) {
    fail("dashboard_radar_route_unexpected_behavior", {
      status: dashboardRadarPage.status,
      location: dashboardRadarLocation || null,
      body_preview_300: truncateText(dashboardRadarHtml, 300),
    });
  }

  checks.push(
    buildCheck("dashboard_radar_alias_or_legacy_compatible", true, {
      status: dashboardRadarPage.status,
      redirect_to_dashboard: isRedirectToDashboard,
      redirect_to_login: isRedirectToLogin,
      legacy_page_detected: isLegacyRadarPage,
      location: dashboardRadarLocation || null,
    })
  );

  const evidence = {
    executed_at: nowIso(),
    smoke_mode: SMOKE_MODE,
    app_url: APP_URL,
    loaded_env_path: loadedEnvPath || null,
    tenant_id: seed.tenantId,
    ad_id: seed.adId,
    tracking_link_id: seed.trackingLinkId,
    actor: {
      email: smokeActor.email,
      user_id: smokeActor.userId,
    },
    cron_auth: CRON_SECRET ? "bearer_secret_env" : "none_dev_mode",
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
      radar_source: radarSource,
      radar_warning: radarWarning,
      sample_match: radarMatch || null,
    },
    dashboard_overview_api: {
      status: overviewResponse.status,
      total_ads: overviewTotalAds,
    },
    dashboard_radar: {
      status: dashboardRadarPage.status,
      redirect_to_dashboard: isRedirectToDashboard,
      redirect_to_login: isRedirectToLogin,
      legacy_page_detected: isLegacyRadarPage,
      location: dashboardRadarLocation || null,
    },
    checks,
  };

  logGateHeader("GATE summary");
  for (const check of checks) {
    console.log(`${check.ok ? "[PASS]" : "[FAIL]"} ${check.name}`);
  }
  console.log(`[PASS] smoke_tracking_spine_gate_total_checks=${checks.length}`);
  console.log(JSON.stringify(evidence, null, 2));
}

run().catch((error) => {
  console.error(`SMOKE_TEST_ERROR: ${error.message}`);
  process.exit(1);
});