import path from "node:path";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL";

type SmokeCheck = {
  key:
    | "invalid_missing_tracking_id"
    | "invalid_missing_currency"
    | "invalid_missing_provider_order_id"
    | "valid_webhook_sale_accepted"
    | "tracking_event_persisted"
    | "canonical_order_persisted"
    | "webhook_sale_idempotent"
    | "attribution_result_persisted"
    | "radar_not_silent";
  status: CheckStatus;
  details: Record<string, unknown>;
};

type SmokeActor = {
  tenantId: string;
  userId: string;
  email: string;
  bearer: string;
};

type SmokeSeed = {
  tenantId: string;
  adId: string;
  trackingLinkId: string;
  slug: string;
};

// Script de smoke: usa tabelas reais do Supabase sem depender dos tipos gerados do projeto.
type SmokeSupabaseClient = SupabaseClient;

const APP_ORIGIN = readEnv("APP_ORIGIN") || readEnv("SMOKE_APP_URL") || "http://localhost:3000";
const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
const ANON_KEY =
  readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
const CRON_SECRET =
  readEnv("CRON_SECRET") || readEnv("VERCEL_CRON_SECRET") || readEnv("CONTROL_ROOM_SECRET");
const VERCEL_AUTOMATION_BYPASS_SECRET = readEnv("VERCEL_AUTOMATION_BYPASS_SECRET");

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function nowIso(): string {
  return new Date().toISOString();
}

function assertRequiredEnv() {
  const missing = [
    ["NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL", SUPABASE_URL],
    [
      "NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      ANON_KEY,
    ],
    ["SUPABASE_SERVICE_ROLE_KEY", SERVICE_ROLE_KEY],
  ]
    .filter(([, value]) => !value)
    .map(([label]) => label);

  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(", ")}`);
  }
}

function pass(key: SmokeCheck["key"], details: Record<string, unknown> = {}): SmokeCheck {
  return { key, status: "PASS", details };
}

function fail(key: SmokeCheck["key"], details: Record<string, unknown> = {}): SmokeCheck {
  return { key, status: "FAIL", details };
}

async function parseJsonSafe(response: Response): Promise<Record<string, unknown> | null> {
  return (await response.json().catch(() => null)) as Record<string, unknown> | null;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 30000
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = new Headers();

    if (VERCEL_AUTOMATION_BYPASS_SECRET) {
      headers.set("x-vercel-protection-bypass", VERCEL_AUTOMATION_BYPASS_SECRET);
    }

    if (options.headers) {
      const incoming = new Headers(options.headers);
      incoming.forEach((value, key) => headers.set(key, value));
    }

    return await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function createSmokeCredentials() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    email: `smoke.webhook.sale.${suffix}@origemads.local`,
    password: `Tmp!${Date.now()}Aa`,
  };
}

function getStringField(row: unknown, field: string): string | null {
  if (!row || typeof row !== "object") {
    return null;
  }

  const value = (row as Record<string, unknown>)[field];

  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

async function ensureTenantForUser(
  admin: SmokeSupabaseClient,
  userId: string,
  email: string
): Promise<string> {
  const existingTenant = await admin
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();

  if (existingTenant.error) {
    throw new Error(`resolve tenant failed: ${existingTenant.error.message}`);
  }

  const existingTenantId = getStringField(existingTenant.data, "id");

  if (existingTenantId) {
    return existingTenantId;
  }

  const tenantId = randomUUID();
  const createdAt = nowIso();

  const insertTenant = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Webhook Sale",
    email,
    owner_id: userId,
    created_at: createdAt,
  });

  if (insertTenant.error) {
    throw new Error(`create tenant failed: ${insertTenant.error.message}`);
  }

  return tenantId;
}

async function bindUserToTenant(
  admin: SmokeSupabaseClient,
  params: { userId: string; tenantId: string; email: string }
) {
  const timestamp = nowIso();

  const profile = await admin.from("users_profile").upsert(
    {
      user_id: params.userId,
      email: params.email,
      full_name: "Smoke Webhook Sale User",
      tenant_id: params.tenantId,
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
      tenant_id: params.tenantId,
      user_id: params.userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );

  if (member.error) {
    throw new Error(`tenant_members upsert failed: ${member.error.message}`);
  }
}

async function createSmokeActor(
  admin: SmokeSupabaseClient,
  anon: SmokeSupabaseClient
): Promise<SmokeActor> {
  const credentials = createSmokeCredentials();

  const createdUser = await admin.auth.admin.createUser({
    email: credentials.email,
    password: credentials.password,
    email_confirm: true,
  });

  if (createdUser.error || !createdUser.data.user?.id) {
    throw new Error(
      `create smoke user failed: ${createdUser.error?.message || "missing user id"}`
    );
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

async function seedBaseData(
  admin: SmokeSupabaseClient,
  tenantId: string
): Promise<SmokeSeed> {
  const now = nowIso();
  const adId = randomUUID();
  const trackingLinkId = randomUUID();
  const slug = `smoke-webhook-sale-${Date.now().toString(36)}`;
  const refCode = `sws${Date.now().toString(36).slice(-9)}`;

  const adResult = await admin
    .from("ads")
    .upsert(
      {
        id: adId,
        tenant_id: tenantId,
        name: "Smoke Webhook Sale Ad",
        destination_url: "https://example.com/webhook-sale-smoke",
        ad_spend: 50,
        platform: "meta",
        created_at: now,
      },
      { onConflict: "id" }
    )
    .select("id")
    .single();

  if (adResult.error) {
    throw new Error(`seed ads failed: ${adResult.error.message}`);
  }

  const linkResult = await admin
    .from("tracking_links")
    .upsert(
      {
        id: trackingLinkId,
        tenant_id: tenantId,
        name: "Smoke Webhook Sale Link",
        slug,
        destination_type: "url",
        destination_url: "https://example.com/webhook-sale-smoke",
        ad_id: adId,
        active: true,
        ref_code: refCode,
        link_code: refCode,
        channel: "meta",
        created_at: now,
        updated_at: now,
      },
      { onConflict: "id" }
    )
    .select("id, slug")
    .single();

  if (linkResult.error) {
    throw new Error(`seed tracking_links failed: ${linkResult.error.message}`);
  }

  return {
    tenantId,
    adId,
    trackingLinkId,
    slug,
  };
}

function extractTrackingIdFromLocation(location: string | null): string | null {
  if (!location) return null;

  try {
    const url = new URL(location);
    const trackingId = url.searchParams.get("tracking_id");

    return trackingId && trackingId.trim() ? trackingId.trim() : null;
  } catch {
    return null;
  }
}

async function createRealTrackingId(seed: SmokeSeed): Promise<string> {
  const response = await fetchWithTimeout(
    `${APP_ORIGIN}/api/track/${seed.adId}?utm_source=smoke&utm_campaign=webhook-sale`,
    {
      method: "GET",
      redirect: "manual",
    },
    20000
  );

  const location = response.headers.get("location");
  const trackingId = extractTrackingIdFromLocation(location);

  if (!trackingId) {
    const bodyPreview = await response.text().catch(() => "");
    throw new Error(
      `expected tracking_id in redirect location; status=${response.status}; location=${location}; body=${bodyPreview.slice(
        0,
        300
      )}`
    );
  }

  return trackingId;
}

async function postWebhookSale(body: Record<string, unknown>): Promise<{
  status: number;
  payload: Record<string, unknown> | null;
}> {
  const response = await fetchWithTimeout(
    `${APP_ORIGIN}/api/webhooks/sale?provider=legacy`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    },
    30000
  );

  return {
    status: response.status,
    payload: await parseJsonSafe(response),
  };
}

async function countRows(
  admin: SmokeSupabaseClient,
  table: string,
  filters: Record<string, string>
): Promise<number> {
  let query = admin.from(table).select("id", { count: "exact", head: true });

  for (const [field, value] of Object.entries(filters)) {
    query = query.eq(field, value);
  }

  const result = await query;

  if (result.error) {
    throw new Error(`${table} count failed: ${result.error.message}`);
  }

  return result.count ?? 0;
}

async function run() {
  assertRequiredEnv();

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY) as SmokeSupabaseClient;
  const anon = createClient(SUPABASE_URL, ANON_KEY) as SmokeSupabaseClient;
  const actor = await createSmokeActor(admin, anon);
  const seed = await seedBaseData(admin, actor.tenantId);
  const trackingId = await createRealTrackingId(seed);
  const providerOrderId = `provider-order-${trackingId}`;
  const checks: SmokeCheck[] = [];

  const missingTracking = await postWebhookSale({
    revenue: 123.45,
    currency: "BRL",
    external_order_id: `missing-tracking-${Date.now()}`,
  });
  checks.push(
    missingTracking.status === 400
      ? pass("invalid_missing_tracking_id", { status: missingTracking.status })
      : fail("invalid_missing_tracking_id", {
          status: missingTracking.status,
          payload: missingTracking.payload,
        })
  );

  const missingCurrency = await postWebhookSale({
    tracking_id: trackingId,
    revenue: 123.45,
    external_order_id: `missing-currency-${Date.now()}`,
  });
  checks.push(
    missingCurrency.status === 400
      ? pass("invalid_missing_currency", { status: missingCurrency.status })
      : fail("invalid_missing_currency", {
          status: missingCurrency.status,
          payload: missingCurrency.payload,
        })
  );

  const missingProviderOrderId = await postWebhookSale({
    tracking_id: trackingId,
    revenue: 123.45,
    currency: "BRL",
  });
  checks.push(
    missingProviderOrderId.status === 400
      ? pass("invalid_missing_provider_order_id", { status: missingProviderOrderId.status })
      : fail("invalid_missing_provider_order_id", {
          status: missingProviderOrderId.status,
          payload: missingProviderOrderId.payload,
        })
  );

  const validPayload = {
    tracking_id: trackingId,
    revenue: 123.45,
    currency: "BRL",
    external_order_id: providerOrderId,
    customer_email: "smoke.customer@origemads.local",
    customer_phone: "5551999999999",
    outcome_source: "webhook_sale_smoke",
  };

  const validSale = await postWebhookSale(validPayload);
  checks.push(
    validSale.status >= 200 && validSale.status < 300
      ? pass("valid_webhook_sale_accepted", {
          status: validSale.status,
          payload: validSale.payload,
        })
      : fail("valid_webhook_sale_accepted", {
          status: validSale.status,
          payload: validSale.payload,
        })
  );

  const trackingEventLookup = await admin
    .from("tracking_events")
    .select("id, tenant_id, tracking_id, revenue, metadata, unique_external_id")
    .eq("tenant_id", seed.tenantId)
    .eq("tracking_id", trackingId)
    .eq("event_type", "sale")
    .eq("unique_external_id", providerOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  checks.push(
    !trackingEventLookup.error && trackingEventLookup.data
      ? pass("tracking_event_persisted", {
          tracking_event_id: trackingEventLookup.data.id,
          provider_order_id: trackingEventLookup.data.unique_external_id,
        })
      : fail("tracking_event_persisted", {
          error: trackingEventLookup.error?.message || "not_found",
        })
  );

  const orderLookup = await admin
    .from("orders")
    .select("id, tenant_id, order_id, external_order_id, revenue")
    .eq("tenant_id", seed.tenantId)
    .eq("order_id", providerOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  checks.push(
    !orderLookup.error && orderLookup.data
      ? pass("canonical_order_persisted", {
          order_id: orderLookup.data.id,
          provider_order_id: orderLookup.data.order_id,
          external_order_id: orderLookup.data.external_order_id,
          revenue: orderLookup.data.revenue,
        })
      : fail("canonical_order_persisted", {
          error: orderLookup.error?.message || "not_found",
        })
  );

  const orderCountBeforeDuplicate = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: providerOrderId,
  });

  const duplicateSale = await postWebhookSale(validPayload);
  const orderCountAfterDuplicate = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: providerOrderId,
  });

  checks.push(
    duplicateSale.status >= 200 &&
      duplicateSale.status < 300 &&
      orderCountAfterDuplicate === orderCountBeforeDuplicate
      ? pass("webhook_sale_idempotent", {
          status: duplicateSale.status,
          before: orderCountBeforeDuplicate,
          after: orderCountAfterDuplicate,
          payload: duplicateSale.payload,
        })
      : fail("webhook_sale_idempotent", {
          status: duplicateSale.status,
          before: orderCountBeforeDuplicate,
          after: orderCountAfterDuplicate,
          payload: duplicateSale.payload,
        })
  );

  const cronHeaders: Record<string, string> = {};
  if (CRON_SECRET) {
    cronHeaders.Authorization = `Bearer ${CRON_SECRET}`;
  }

  const attributionResponse = await fetchWithTimeout(
    `${APP_ORIGIN}/api/cron/attribution?tenant_id=${seed.tenantId}&limit=1000`,
    {
      method: "GET",
      headers: cronHeaders,
    },
    45000
  );

  const attributionPayload = await parseJsonSafe(attributionResponse);

  const attributionLookup = orderLookup.data?.id
    ? await admin
        .from("attribution_results")
        .select("id, tenant_id, order_id, tracking_id, attributed_revenue")
        .eq("tenant_id", seed.tenantId)
        .eq("order_id", orderLookup.data.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
    : null;

  checks.push(
    attributionResponse.ok && attributionLookup && !attributionLookup.error && attributionLookup.data
      ? pass("attribution_result_persisted", {
          attribution_result_id: attributionLookup.data.id,
          tracking_id: attributionLookup.data.tracking_id,
          attributed_revenue: attributionLookup.data.attributed_revenue,
        })
      : fail("attribution_result_persisted", {
          attribution_status: attributionResponse.status,
          attribution_payload: attributionPayload,
          lookup_error: attributionLookup?.error?.message || "not_found",
        })
  );

  const radarResponse = await fetchWithTimeout(
    `${APP_ORIGIN}/api/radar`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${actor.bearer}`,
      },
    },
    30000
  );
  const radarPayload = await parseJsonSafe(radarResponse);
  const radarRows = Array.isArray(radarPayload?.radar) ? radarPayload.radar : [];
  const radarWarning = typeof radarPayload?.radar_warning === "string" ? radarPayload.radar_warning : null;

  checks.push(
    radarResponse.ok && (radarRows.length > 0 || radarWarning)
      ? pass("radar_not_silent", {
          status: radarResponse.status,
          radar_rows_count: radarRows.length,
          radar_warning: radarWarning,
        })
      : fail("radar_not_silent", {
          status: radarResponse.status,
          payload: radarPayload,
        })
  );

  const failures = checks.filter((check) => check.status === "FAIL");
  const report = {
    ok: failures.length === 0,
    app_origin: APP_ORIGIN,
    tenant_id: seed.tenantId,
    ad_id: seed.adId,
    tracking_link_id: seed.trackingLinkId,
    tracking_id: trackingId,
    provider_order_id: providerOrderId,
    checks,
    failures,
  };

  console.log(JSON.stringify(report, null, 2));
  console.log(
    `WEBHOOK_SALE_SMOKE_SUMMARY webhook_sale_contract=${
      failures.length === 0 ? "PASS" : "FAIL"
    } checks=${checks.length} failures=${failures.length}`
  );

  if (failures.length > 0) {
    process.exit(1);
  }
}

run().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : "unknown_error",
      },
      null,
      2
    )
  );
  process.exit(1);
});
