import path from "node:path";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHmac, randomUUID } from "node:crypto";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckSeverity = "INFO" | "WARNING" | "BLOQUEADOR_CRITICO";

type SmokeCheckKey =
  | "invalid_missing_tracking_id"
  | "invalid_missing_currency"
  | "invalid_missing_provider_order_id"
  | "valid_webhook_sale_accepted"
  | "crm_deal_won_valid"
  | "gateway_payment_approved_valid"
  | "crm_missing_tracking_id_rejected"
  | "gateway_missing_idempotency_rejected"
  | "crm_gateway_duplicate_idempotent"
  | "tracking_event_persisted"
  | "legacy_metadata_sale_value_fallback"
  | "canonical_order_persisted"
  | "webhook_sale_idempotent"
  | "attribution_result_persisted"
  | "radar_not_silent"
  | "source_token_valid_same_tenant"
  | "source_token_invalid_no_writes"
  | "source_token_inactive_no_writes"
  | "source_token_revoked_no_writes"
  | "source_token_tenant_mismatch_no_writes"
  | "source_token_valid_missing_tracking_id_no_order"
  | "source_token_report_redacted"
  | "shopify_valid_hmac_with_tracking_id"
  | "shopify_duplicate_idempotent"
  | "shopify_missing_tracking_id_no_order"
  | "shopify_invalid_hmac_no_writes"
  | "shopify_invalid_money_detected"
  | "legacy_trk_tracking_id_normalized";

type SmokeCheck = {
  key: SmokeCheckKey;
  status: CheckStatus;
  severity: CheckSeverity;
  evidence: string;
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

type SmokeSupabaseClient = SupabaseClient;
type PostResult = { status: number; payload: Record<string, unknown> | null };

const APP_ORIGIN = readEnv("APP_ORIGIN") || readEnv("SMOKE_APP_URL");
const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
const ANON_KEY =
  readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
const CRON_SECRET =
  readEnv("CRON_SECRET") || readEnv("VERCEL_CRON_SECRET") || readEnv("CONTROL_ROOM_SECRET");
const VERCEL_AUTOMATION_BYPASS_SECRET = readEnv("VERCEL_AUTOMATION_BYPASS_SECRET");
const SMOKE_SHOPIFY_STORE_DOMAIN = readEnv("SMOKE_SHOPIFY_STORE_DOMAIN");
const SMOKE_SHOPIFY_WEBHOOK_SECRET = readEnv("SMOKE_SHOPIFY_WEBHOOK_SECRET");
const SALES_SOURCE_SECRET_PEPPER = readEnv("SALES_SOURCE_SECRET_PEPPER");

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function nowIso(): string {
  return new Date().toISOString();
}

function getPayloadPreview(payload: Record<string, unknown> | null): string {
  if (!payload) return "null_payload";
  const keys = Object.keys(payload).slice(0, 8);
  return `payload_keys=${keys.join(",") || "none"}`;
}

function getTokenShape(token: string | null): string {
  if (!token) return "missing";
  return `${token.slice(0, 10)}...len${token.length}`;
}

function makeCheck(
  key: SmokeCheckKey,
  status: CheckStatus,
  severity: CheckSeverity,
  evidence: string,
  details: Record<string, unknown> = {}
): SmokeCheck {
  return { key, status, severity, evidence, details };
}

function parseRequiredEnv() {
  const missingCritical: string[] = [];
  if (!APP_ORIGIN) missingCritical.push("APP_ORIGIN or SMOKE_APP_URL");
  if (!SUPABASE_URL) missingCritical.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!ANON_KEY) {
    missingCritical.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!SERVICE_ROLE_KEY) missingCritical.push("SUPABASE_SERVICE_ROLE_KEY");
  return {
    missingCritical,
    hasSalesSourcePepper: Boolean(SALES_SOURCE_SECRET_PEPPER),
    hasShopifyEnv: Boolean(SMOKE_SHOPIFY_STORE_DOMAIN && SMOKE_SHOPIFY_WEBHOOK_SECRET),
    missingShopify: [
      !SMOKE_SHOPIFY_STORE_DOMAIN ? "SMOKE_SHOPIFY_STORE_DOMAIN" : null,
      !SMOKE_SHOPIFY_WEBHOOK_SECRET ? "SMOKE_SHOPIFY_WEBHOOK_SECRET" : null,
    ].filter(Boolean) as string[],
  };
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
    return await fetch(url, { ...options, headers, signal: controller.signal });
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
  if (!row || typeof row !== "object") return null;
  const value = (row as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

async function ensureTenantForUser(
  admin: SmokeSupabaseClient,
  userId: string,
  email: string
): Promise<string> {
  const existingTenant = await admin.from("tenants").select("id").eq("owner_id", userId).limit(1).maybeSingle();
  if (existingTenant.error) throw new Error(`resolve tenant failed: ${existingTenant.error.message}`);
  const existingTenantId = getStringField(existingTenant.data, "id");
  if (existingTenantId) return existingTenantId;
  const tenantId = randomUUID();
  const insertTenant = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Webhook Sale",
    email,
    owner_id: userId,
    created_at: nowIso(),
  });
  if (insertTenant.error) throw new Error(`create tenant failed: ${insertTenant.error.message}`);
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
  if (profile.error) throw new Error(`users_profile upsert failed: ${profile.error.message}`);
  const member = await admin.from("tenant_members").upsert(
    {
      tenant_id: params.tenantId,
      user_id: params.userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );
  if (member.error) throw new Error(`tenant_members upsert failed: ${member.error.message}`);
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
  return { tenantId, userId, email: credentials.email, bearer: login.data.session.access_token };
}

async function seedBaseData(admin: SmokeSupabaseClient, tenantId: string): Promise<SmokeSeed> {
  const now = nowIso();
  const adId = randomUUID();
  const trackingLinkId = randomUUID();
  const slug = `smoke-webhook-sale-${Date.now().toString(36)}`;
  const refCode = `sws${Date.now().toString(36).slice(-9)}`;

  const adResult = await admin
    .from("ads")
    .upsert(
      { id: adId, tenant_id: tenantId, name: "Smoke Webhook Sale Ad", destination_url: "https://example.com/webhook-sale-smoke", ad_spend: 50, platform: "meta", created_at: now },
      { onConflict: "id" }
    )
    .select("id")
    .single();
  if (adResult.error) throw new Error(`seed ads failed: ${adResult.error.message}`);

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
  if (linkResult.error) throw new Error(`seed tracking_links failed: ${linkResult.error.message}`);
  return { tenantId, adId, trackingLinkId, slug };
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
    { method: "GET", redirect: "manual" },
    20000
  );
  const location = response.headers.get("location");
  const trackingId = extractTrackingIdFromLocation(location);
  if (!trackingId) {
    const bodyPreview = await response.text().catch(() => "");
    throw new Error(`expected tracking_id in redirect location; status=${response.status}; location=${location}; body=${bodyPreview.slice(0, 300)}`);
  }
  return trackingId;
}

async function postWebhookSaleLegacy(
  body: Record<string, unknown>,
  headers?: Record<string, string>
): Promise<PostResult> {
  const response = await fetchWithTimeout(
    `${APP_ORIGIN}/api/webhooks/sale?provider=legacy`,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...(headers ?? {}) },
      body: JSON.stringify(body),
    },
    30000
  );
  return { status: response.status, payload: await parseJsonSafe(response) };
}

async function createSalesSource(
  bearer: string,
  name: string
): Promise<{ sourceId: string; token: string }> {
  const response = await fetchWithTimeout(
    `${APP_ORIGIN}/api/sales-sources`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${bearer}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        source_type: "crm",
        provider: "custom",
        name,
      }),
    },
    30000
  );
  const payload = await parseJsonSafe(response);
  const item = payload?.item;
  const sourceId =
    item && typeof item === "object" && typeof (item as Record<string, unknown>).id === "string"
      ? ((item as Record<string, unknown>).id as string)
      : null;
  const token = typeof payload?.secret === "string" ? payload.secret : null;

  if (response.status !== 201 || !sourceId || !token) {
    throw new Error(`create sales source failed: status=${response.status}`);
  }

  return { sourceId, token };
}

async function updateSalesSourceStatus(
  admin: SmokeSupabaseClient,
  params: { sourceId: string; status: "inactive" | "revoked" }
) {
  const result = await admin
    .from("sales_sources")
    .update({ status: params.status })
    .eq("id", params.sourceId);
  if (result.error) {
    throw new Error(`update sales source status failed: ${result.error.message}`);
  }
}

function signShopifyBody(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
}

async function postWebhookSaleShopify(
  rawBody: string,
  params: { shopDomain: string; secret: string; invalidHmac?: boolean }
): Promise<PostResult> {
  const validHmac = signShopifyBody(rawBody, params.secret);
  const sentHmac = params.invalidHmac ? `${validHmac.slice(0, 8)}invalid` : validHmac;
  const response = await fetchWithTimeout(
    `${APP_ORIGIN}/api/webhooks/sale?provider=shopify`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-shopify-shop-domain": params.shopDomain,
        "x-shopify-hmac-sha256": sentHmac,
      },
      body: rawBody,
    },
    30000
  );
  return { status: response.status, payload: await parseJsonSafe(response) };
}

async function countRows(admin: SmokeSupabaseClient, table: string, filters: Record<string, string>): Promise<number> {
  let query = admin.from(table).select("id", { count: "exact", head: true });
  for (const [field, value] of Object.entries(filters)) query = query.eq(field, value);
  const result = await query;
  if (result.error) throw new Error(`${table} count failed: ${result.error.message}`);
  return result.count ?? 0;
}

function buildShopifyPayload(params: { externalId: string; totalPrice: string | null; trackingId?: string; tenantIdPoison?: string }): string {
  const noteAttributes = params.trackingId ? [{ name: "tracking_id", value: params.trackingId }] : [{ name: "source", value: "smoke" }];
  const payload: Record<string, unknown> = {
    id: params.externalId,
    admin_graphql_api_id: `gid://shopify/Order/${params.externalId}`,
    total_price: params.totalPrice,
    currency: "BRL",
    note_attributes: noteAttributes,
    email: "shopify.smoke@origemads.local",
  };
  if (params.tenantIdPoison) payload.tenant_id = params.tenantIdPoison;
  return JSON.stringify(payload);
}

function expectedShopifyOrderKey(shopifyOrderId: string): string {
  return `shopify:${shopifyOrderId}`;
}

async function prepareTenantForShopify(
  admin: SmokeSupabaseClient,
  tenantId: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!SMOKE_SHOPIFY_STORE_DOMAIN || !SMOKE_SHOPIFY_WEBHOOK_SECRET) {
    return { ok: false, reason: "missing_shopify_env" };
  }

  const conflict = await admin
    .from("tenants")
    .select("id")
    .eq("store_domain", SMOKE_SHOPIFY_STORE_DOMAIN)
    .neq("id", tenantId)
    .limit(1)
    .maybeSingle();

  if (conflict.error) {
    return { ok: false, reason: `tenant_conflict_lookup_error:${conflict.error.message}` };
  }
  if (conflict.data?.id) {
    return { ok: false, reason: "store_domain_belongs_to_other_tenant" };
  }

  const updateResult = await admin
    .from("tenants")
    .update({
      store_domain: SMOKE_SHOPIFY_STORE_DOMAIN,
      webhook_secret: SMOKE_SHOPIFY_WEBHOOK_SECRET,
    })
    .eq("id", tenantId);

  if (updateResult.error) {
    return { ok: false, reason: `tenant_shopify_update_error:${updateResult.error.message}` };
  }

  return { ok: true };
}

async function run() {
  const env = parseRequiredEnv();
  const checks: SmokeCheck[] = [];

  if (env.missingCritical.length > 0) {
    const allKeys: SmokeCheckKey[] = [
      "invalid_missing_tracking_id","invalid_missing_currency","invalid_missing_provider_order_id","valid_webhook_sale_accepted","crm_deal_won_valid","gateway_payment_approved_valid","crm_missing_tracking_id_rejected","gateway_missing_idempotency_rejected","crm_gateway_duplicate_idempotent","tracking_event_persisted","legacy_metadata_sale_value_fallback","canonical_order_persisted","webhook_sale_idempotent","attribution_result_persisted","radar_not_silent","source_token_valid_same_tenant","source_token_invalid_no_writes","source_token_inactive_no_writes","source_token_revoked_no_writes","source_token_tenant_mismatch_no_writes","source_token_valid_missing_tracking_id_no_order","source_token_report_redacted","shopify_valid_hmac_with_tracking_id","shopify_duplicate_idempotent","shopify_missing_tracking_id_no_order","shopify_invalid_hmac_no_writes","shopify_invalid_money_detected",
    ];
    for (const key of allKeys) {
      checks.push(makeCheck(key, "NOT_EXECUTED", "WARNING", "env crítica ausente; smoke não executado", { missing_env: env.missingCritical }));
    }
    return printReport(checks, { app_origin: APP_ORIGIN || null, missing_critical_env: env.missingCritical });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY) as SmokeSupabaseClient;
  const anon = createClient(SUPABASE_URL, ANON_KEY) as SmokeSupabaseClient;
  const actor = await createSmokeActor(admin, anon);
  const seed = await seedBaseData(admin, actor.tenantId);
  const trackingId = await createRealTrackingId(seed);
  const providerOrderId = `provider-order-${trackingId}`;

  const missingTracking = await postWebhookSaleLegacy({ revenue: 123.45, currency: "BRL", external_order_id: `missing-tracking-${Date.now()}` });
  checks.push(missingTracking.status === 400 ? makeCheck("invalid_missing_tracking_id", "PASS", "INFO", "legacy rejeitou sem tracking_id", { status: missingTracking.status }) : makeCheck("invalid_missing_tracking_id", "FAIL", "INFO", "legacy aceitou sem tracking_id", { status: missingTracking.status, payload_preview: getPayloadPreview(missingTracking.payload) }));

  const missingCurrency = await postWebhookSaleLegacy({ tracking_id: trackingId, revenue: 123.45, external_order_id: `missing-currency-${Date.now()}` });
  checks.push(missingCurrency.status === 400 ? makeCheck("invalid_missing_currency", "PASS", "INFO", "legacy rejeitou sem currency", { status: missingCurrency.status }) : makeCheck("invalid_missing_currency", "FAIL", "INFO", "legacy aceitou sem currency", { status: missingCurrency.status, payload_preview: getPayloadPreview(missingCurrency.payload) }));

  const missingProviderOrderId = await postWebhookSaleLegacy({ tracking_id: trackingId, revenue: 123.45, currency: "BRL" });
  checks.push(missingProviderOrderId.status === 400 ? makeCheck("invalid_missing_provider_order_id", "PASS", "INFO", "legacy rejeitou sem external_order_id", { status: missingProviderOrderId.status }) : makeCheck("invalid_missing_provider_order_id", "FAIL", "INFO", "legacy aceitou sem external_order_id", { status: missingProviderOrderId.status, payload_preview: getPayloadPreview(missingProviderOrderId.payload) }));

  const validPayload = { tracking_id: trackingId, revenue: 123.45, currency: "BRL", external_order_id: providerOrderId, customer_email: "smoke.customer@origemads.local", customer_phone: "5551999999999", outcome_source: "webhook_sale_smoke" };
  const validSale = await postWebhookSaleLegacy(validPayload);
  checks.push(validSale.status >= 200 && validSale.status < 300 ? makeCheck("valid_webhook_sale_accepted", "PASS", "INFO", "legacy aceitou payload válido", { status: validSale.status }) : makeCheck("valid_webhook_sale_accepted", "FAIL", "INFO", "legacy rejeitou payload válido", { status: validSale.status, payload_preview: getPayloadPreview(validSale.payload) }));

  const crmOrderId = `crm-deal-${trackingId}`;
  const crmPayload = {
    tracking_id: trackingId,
    revenue: 187.9,
    currency: "BRL",
    external_order_id: crmOrderId,
    outcome_source: "crm",
    customer_email: "crm.won@origemads.local",
    customer_phone: "5551199990001",
  };
  const crmSale = await postWebhookSaleLegacy(crmPayload);
  const crmTrackingLookup = await admin
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", seed.tenantId)
    .eq("event_type", "sale")
    .eq("tracking_id", trackingId)
    .eq("unique_external_id", crmOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const crmOrderLookup = await admin
    .from("orders")
    .select("id, order_id")
    .eq("tenant_id", seed.tenantId)
    .eq("order_id", crmOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const crmValid = crmSale.status >= 200 && crmSale.status < 300 && !!crmTrackingLookup.data && !!crmOrderLookup.data;
  checks.push(
    crmValid
      ? makeCheck("crm_deal_won_valid", "PASS", "INFO", "CRM deal won válido criou tracking_event e order", {
          status: crmSale.status,
          tracking_event_id: crmTrackingLookup.data?.id ?? null,
          order_id: crmOrderLookup.data?.order_id ?? null,
        })
      : makeCheck("crm_deal_won_valid", "FAIL", "BLOQUEADOR_CRITICO", "CRM deal won válido não persistiu cadeia mínima", {
          status: crmSale.status,
          tracking_event_found: !!crmTrackingLookup.data,
          order_found: !!crmOrderLookup.data,
          tracking_error: crmTrackingLookup.error?.message ?? null,
          order_error: crmOrderLookup.error?.message ?? null,
          payload_preview: getPayloadPreview(crmSale.payload),
        })
  );

  const gatewayOrderId = `gateway-payment-${trackingId}`;
  const gatewayPayload = {
    tracking_id: trackingId,
    revenue: 219.5,
    currency: "BRL",
    external_order_id: gatewayOrderId,
    outcome_source: "gateway",
  };
  const gatewaySale = await postWebhookSaleLegacy(gatewayPayload);
  const gatewayTrackingLookup = await admin
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", seed.tenantId)
    .eq("event_type", "sale")
    .eq("tracking_id", trackingId)
    .eq("unique_external_id", gatewayOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const gatewayOrderLookup = await admin
    .from("orders")
    .select("id, order_id")
    .eq("tenant_id", seed.tenantId)
    .eq("order_id", gatewayOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const gatewayValid = gatewaySale.status >= 200 && gatewaySale.status < 300 && !!gatewayTrackingLookup.data && !!gatewayOrderLookup.data;
  checks.push(
    gatewayValid
      ? makeCheck("gateway_payment_approved_valid", "PASS", "INFO", "Gateway payment approved válido criou tracking_event e order", {
          status: gatewaySale.status,
          tracking_event_id: gatewayTrackingLookup.data?.id ?? null,
          order_id: gatewayOrderLookup.data?.order_id ?? null,
        })
      : makeCheck("gateway_payment_approved_valid", "FAIL", "BLOQUEADOR_CRITICO", "Gateway payment approved válido não persistiu cadeia mínima", {
          status: gatewaySale.status,
          tracking_event_found: !!gatewayTrackingLookup.data,
          order_found: !!gatewayOrderLookup.data,
          tracking_error: gatewayTrackingLookup.error?.message ?? null,
          order_error: gatewayOrderLookup.error?.message ?? null,
          payload_preview: getPayloadPreview(gatewaySale.payload),
        })
  );

  // legacy_trk_tracking_id_normalized: verifica que trk:<uuid> é aceito e persistido como UUID puro
  const trkOrderId = `provider-order-trk-${trackingId}`;
  const trkSale = await postWebhookSaleLegacy({
    tracking_id: `trk:${trackingId}`,
    revenue: 99.9,
    currency: "BRL",
    external_order_id: trkOrderId,
    outcome_source: "trk_normalization_smoke",
  });
  const trkTrackingEventLookup = await admin
    .from("tracking_events")
    .select("id, tracking_id")
    .eq("tenant_id", seed.tenantId)
    .eq("event_type", "sale")
    .eq("tracking_id", trackingId)
    .eq("unique_external_id", trkOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const trkOrderLookup = await admin
    .from("orders")
    .select("id, order_id, tracking_id")
    .eq("tenant_id", seed.tenantId)
    .eq("order_id", trkOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const trkWithPrefixLookup = await admin
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", seed.tenantId)
    .eq("tracking_id", `trk:${trackingId}`)
    .limit(1)
    .maybeSingle();
  const trkNormalizedOk =
    trkSale.status >= 200 &&
    trkSale.status < 300 &&
    !!trkTrackingEventLookup.data &&
    !!trkOrderLookup.data &&
    trkOrderLookup.data.tracking_id === trackingId &&
    !trkWithPrefixLookup.data;
  checks.push(
    trkNormalizedOk
      ? makeCheck(
          "legacy_trk_tracking_id_normalized",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "trk:<uuid> aceito, normalizado e persistido como UUID puro",
          {
            status: trkSale.status,
            sent_tracking_id: `trk:${trackingId}`,
            tracking_event_id: trkTrackingEventLookup.data?.id ?? null,
            tracking_event_tracking_id: trkTrackingEventLookup.data?.tracking_id ?? null,
            order_tracking_id: trkOrderLookup.data?.tracking_id ?? null,
            trk_prefix_record_found: !!trkWithPrefixLookup.data,
          }
        )
      : makeCheck(
          "legacy_trk_tracking_id_normalized",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "trk:<uuid> não foi normalizado corretamente",
          {
            status: trkSale.status,
            sent_tracking_id: `trk:${trackingId}`,
            http_ok: trkSale.status >= 200 && trkSale.status < 300,
            tracking_event_found: !!trkTrackingEventLookup.data,
            tracking_event_tracking_id: trkTrackingEventLookup.data?.tracking_id ?? null,
            order_found: !!trkOrderLookup.data,
            order_tracking_id: trkOrderLookup.data?.tracking_id ?? null,
            trk_prefix_record_found: !!trkWithPrefixLookup.data,
            payload_preview: trkSale.payload
              ? JSON.stringify(trkSale.payload).slice(0, 200)
              : null,
          }
        )
  );

  const crmMissingTrackingOrderId = `crm-missing-tracking-${Date.now()}`;
  const crmMissingTrackingOrdersBefore = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: crmMissingTrackingOrderId,
  });
  const crmMissingTrackingAttributionBefore = await countRows(admin, "attribution_results", {
    tenant_id: seed.tenantId,
  });
  const crmMissingTracking = await postWebhookSaleLegacy({
    revenue: 55,
    currency: "BRL",
    external_order_id: crmMissingTrackingOrderId,
    outcome_source: "crm",
  });
  const crmMissingTrackingOrdersAfter = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: crmMissingTrackingOrderId,
  });
  const crmMissingTrackingAttributionAfter = await countRows(admin, "attribution_results", {
    tenant_id: seed.tenantId,
  });
  const crmMissingTrackingRejected =
    crmMissingTracking.status === 400 &&
    crmMissingTrackingOrdersBefore === crmMissingTrackingOrdersAfter &&
    crmMissingTrackingAttributionBefore === crmMissingTrackingAttributionAfter;
  checks.push(
    crmMissingTrackingRejected
      ? makeCheck("crm_missing_tracking_id_rejected", "PASS", "INFO", "CRM sem tracking_id foi rejeitado sem writes", {
          status: crmMissingTracking.status,
        })
      : makeCheck("crm_missing_tracking_id_rejected", "FAIL", "BLOQUEADOR_CRITICO", "CRM sem tracking_id não foi bloqueado corretamente", {
          status: crmMissingTracking.status,
          orders_before: crmMissingTrackingOrdersBefore,
          orders_after: crmMissingTrackingOrdersAfter,
          attribution_before: crmMissingTrackingAttributionBefore,
          attribution_after: crmMissingTrackingAttributionAfter,
          payload_preview: getPayloadPreview(crmMissingTracking.payload),
        })
  );

  const gatewayMissingKey = await postWebhookSaleLegacy({
    tracking_id: trackingId,
    revenue: 77,
    currency: "BRL",
    outcome_source: "gateway",
  });
  const gatewayMissingKeyOrderCount = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: gatewayOrderId,
  });
  checks.push(
    gatewayMissingKey.status === 400
      ? makeCheck("gateway_missing_idempotency_rejected", "PASS", "INFO", "Gateway sem idempotency key foi rejeitado", {
          status: gatewayMissingKey.status,
          canonical_gateway_order_count: gatewayMissingKeyOrderCount,
        })
      : makeCheck("gateway_missing_idempotency_rejected", "FAIL", "BLOQUEADOR_CRITICO", "Gateway sem idempotency key não foi rejeitado", {
          status: gatewayMissingKey.status,
          payload_preview: getPayloadPreview(gatewayMissingKey.payload),
        })
  );

  const crmOrdersBeforeDuplicate = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: crmOrderId,
  });
  const crmDuplicate = await postWebhookSaleLegacy(crmPayload);
  const crmOrdersAfterDuplicate = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: crmOrderId,
  });
  const gatewayOrdersBeforeDuplicate = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: gatewayOrderId,
  });
  const gatewayDuplicate = await postWebhookSaleLegacy(gatewayPayload);
  const gatewayOrdersAfterDuplicate = await countRows(admin, "orders", {
    tenant_id: seed.tenantId,
    order_id: gatewayOrderId,
  });
  const crmGatewayIdempotent =
    crmOrdersBeforeDuplicate === crmOrdersAfterDuplicate &&
    gatewayOrdersBeforeDuplicate === gatewayOrdersAfterDuplicate &&
    crmDuplicate.status >= 200 &&
    crmDuplicate.status < 300 &&
    gatewayDuplicate.status >= 200 &&
    gatewayDuplicate.status < 300;
  checks.push(
    crmGatewayIdempotent
      ? makeCheck("crm_gateway_duplicate_idempotent", "PASS", "INFO", "Duplicidade CRM/Gateway não duplicou orders", {
          crm_before: crmOrdersBeforeDuplicate,
          crm_after: crmOrdersAfterDuplicate,
          gateway_before: gatewayOrdersBeforeDuplicate,
          gateway_after: gatewayOrdersAfterDuplicate,
          crm_status: crmDuplicate.status,
          gateway_status: gatewayDuplicate.status,
        })
      : makeCheck("crm_gateway_duplicate_idempotent", "FAIL", "BLOQUEADOR_CRITICO", "Duplicidade CRM/Gateway criou order extra", {
          crm_before: crmOrdersBeforeDuplicate,
          crm_after: crmOrdersAfterDuplicate,
          gateway_before: gatewayOrdersBeforeDuplicate,
          gateway_after: gatewayOrdersAfterDuplicate,
          crm_status: crmDuplicate.status,
          gateway_status: gatewayDuplicate.status,
        })
  );

  const trackingEventLookup = await admin.from("tracking_events").select("id, unique_external_id, metadata").eq("tenant_id", seed.tenantId).eq("tracking_id", trackingId).eq("event_type", "sale").eq("unique_external_id", providerOrderId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  checks.push(!trackingEventLookup.error && trackingEventLookup.data ? makeCheck("tracking_event_persisted", "PASS", "INFO", "tracking_event de sale persistido", { tracking_event_id: trackingEventLookup.data.id }) : makeCheck("tracking_event_persisted", "FAIL", "INFO", "tracking_event de sale ausente", { error: trackingEventLookup.error?.message || "not_found" }));
  const metadataSaleValueRaw =
    trackingEventLookup.data && trackingEventLookup.data.metadata && typeof trackingEventLookup.data.metadata === "object"
      ? (trackingEventLookup.data.metadata as Record<string, unknown>).sale_value
      : null;
  const metadataSaleValue =
    typeof metadataSaleValueRaw === "number"
      ? metadataSaleValueRaw
      : typeof metadataSaleValueRaw === "string" && metadataSaleValueRaw.trim().length > 0
        ? Number(metadataSaleValueRaw)
        : null;
  checks.push(
    !trackingEventLookup.error &&
      trackingEventLookup.data &&
      Number.isFinite(metadataSaleValue) &&
      metadataSaleValue === validPayload.revenue
      ? makeCheck("legacy_metadata_sale_value_fallback", "PASS", "INFO", "metadata.sale_value herdou revenue no payload legacy sem sale_value", {
          tracking_event_id: trackingEventLookup.data.id,
          expected_sale_value: validPayload.revenue,
          metadata_sale_value: metadataSaleValue,
        })
      : makeCheck("legacy_metadata_sale_value_fallback", "FAIL", "BLOQUEADOR_CRITICO", "metadata.sale_value nao refletiu revenue no payload legacy sem sale_value", {
          tracking_event_found: !!trackingEventLookup.data,
          expected_sale_value: validPayload.revenue,
          metadata_sale_value_raw: metadataSaleValueRaw,
          metadata_sale_value: metadataSaleValue,
          tracking_event_error: trackingEventLookup.error?.message ?? null,
        })
  );

  const orderLookup = await admin.from("orders").select("id, order_id, revenue").eq("tenant_id", seed.tenantId).eq("order_id", providerOrderId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  checks.push(!orderLookup.error && orderLookup.data ? makeCheck("canonical_order_persisted", "PASS", "INFO", "order canônica persistida", { order_id: orderLookup.data.id, revenue: orderLookup.data.revenue }) : makeCheck("canonical_order_persisted", "FAIL", "INFO", "order canônica ausente", { error: orderLookup.error?.message || "not_found" }));

  const orderCountBeforeDuplicate = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: providerOrderId });
  const duplicateSale = await postWebhookSaleLegacy(validPayload);
  const orderCountAfterDuplicate = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: providerOrderId });
  checks.push(duplicateSale.status >= 200 && duplicateSale.status < 300 && orderCountAfterDuplicate === orderCountBeforeDuplicate ? makeCheck("webhook_sale_idempotent", "PASS", "INFO", "legacy idempotente para orders", { before: orderCountBeforeDuplicate, after: orderCountAfterDuplicate }) : makeCheck("webhook_sale_idempotent", "FAIL", "BLOQUEADOR_CRITICO", "duplicidade criou order extra", { before: orderCountBeforeDuplicate, after: orderCountAfterDuplicate }));

  if (!CRON_SECRET) {
    checks.push(makeCheck("attribution_result_persisted", "SKIPPED_ENV", "WARNING", "CRON_SECRET ausente; etapa attribution pulada", { missing_env: "CRON_SECRET" }));
  } else {
    const attributionResponse = await fetchWithTimeout(`${APP_ORIGIN}/api/cron/attribution?tenant_id=${seed.tenantId}&limit=1000`, { method: "GET", headers: { Authorization: `Bearer ${CRON_SECRET}` } }, 45000);
    const attributionLookup = orderLookup.data?.id ? await admin.from("attribution_results").select("id").eq("tenant_id", seed.tenantId).eq("order_id", orderLookup.data.id).order("created_at", { ascending: false }).limit(1).maybeSingle() : null;
    checks.push(attributionResponse.ok && attributionLookup && !attributionLookup.error && attributionLookup.data ? makeCheck("attribution_result_persisted", "PASS", "INFO", "attribution_result persistido", { status: attributionResponse.status }) : makeCheck("attribution_result_persisted", "FAIL", "WARNING", "attribution_result ausente após order válida", { status: attributionResponse.status, lookup_error: attributionLookup?.error?.message || "not_found" }));
  }

  const radarResponse = await fetchWithTimeout(`${APP_ORIGIN}/api/radar`, { method: "GET", headers: { Authorization: `Bearer ${actor.bearer}` } }, 30000);
  const radarPayload = await parseJsonSafe(radarResponse);
  const radarRows = Array.isArray(radarPayload?.radar) ? radarPayload.radar : [];
  const radarWarning = typeof radarPayload?.radar_warning === "string" ? radarPayload.radar_warning : null;
  checks.push(radarResponse.ok && (radarRows.length > 0 || radarWarning) ? makeCheck("radar_not_silent", "PASS", "INFO", "radar respondeu com dados/aviso", { status: radarResponse.status, radar_rows_count: radarRows.length }) : makeCheck("radar_not_silent", "FAIL", "WARNING", "radar sem dados após attribution", { status: radarResponse.status }));

  const sourceTokenKeys: SmokeCheckKey[] = [
    "source_token_valid_same_tenant",
    "source_token_invalid_no_writes",
    "source_token_inactive_no_writes",
    "source_token_revoked_no_writes",
    "source_token_tenant_mismatch_no_writes",
    "source_token_valid_missing_tracking_id_no_order",
    "source_token_report_redacted",
  ];

  if (!env.hasSalesSourcePepper) {
    for (const key of sourceTokenKeys) {
      checks.push(
        makeCheck(key, "SKIPPED_ENV", "WARNING", "env de source token ausente", {
          missing_env: ["source_token_env"],
        })
      );
    }
  } else {
    const sourceTokenShapes: string[] = [];

    const invalidSourceOrderId = `source-invalid-${trackingId}`;
    const invalidSourceTrackingBefore = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: invalidSourceOrderId });
    const invalidSourceOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: invalidSourceOrderId });
    const invalidSourceResponse = await postWebhookSaleLegacy(
      {
        tracking_id: trackingId,
        revenue: 51.2,
        currency: "BRL",
        external_order_id: invalidSourceOrderId,
        outcome_source: "source_token_invalid",
      },
      { "x-origem-source-token": "invalid-source-token" }
    );
    const invalidSourceTrackingAfter = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: invalidSourceOrderId });
    const invalidSourceOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: invalidSourceOrderId });
    const invalidSourceBlocked =
      (invalidSourceResponse.status === 401 || invalidSourceResponse.status === 403) &&
      invalidSourceTrackingAfter === invalidSourceTrackingBefore &&
      invalidSourceOrdersAfter === invalidSourceOrdersBefore;
    checks.push(
      invalidSourceBlocked
        ? makeCheck("source_token_invalid_no_writes", "PASS", "INFO", "source token inválido rejeitado sem writes", {
            status: invalidSourceResponse.status,
          })
        : makeCheck("source_token_invalid_no_writes", "FAIL", "BLOQUEADOR_CRITICO", "source token inválido gerou write ou não foi rejeitado", {
            status: invalidSourceResponse.status,
            tracking_before: invalidSourceTrackingBefore,
            tracking_after: invalidSourceTrackingAfter,
            orders_before: invalidSourceOrdersBefore,
            orders_after: invalidSourceOrdersAfter,
            payload_preview: getPayloadPreview(invalidSourceResponse.payload),
          })
    );

    const activeSource = await createSalesSource(actor.bearer, `Webhook Source Active ${Date.now()}`);
    sourceTokenShapes.push(getTokenShape(activeSource.token));
    const sourceOrderId = `source-valid-${trackingId}`;
    const sourceTrackingBefore = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: sourceOrderId });
    const sourceOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: sourceOrderId });
    const sourceValidResponse = await postWebhookSaleLegacy(
      {
        tracking_id: trackingId,
        revenue: 321.45,
        currency: "BRL",
        external_order_id: sourceOrderId,
        outcome_source: "source_token_valid",
      },
      { "x-origem-source-token": activeSource.token }
    );
    const sourceTrackingAfter = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: sourceOrderId });
    const sourceOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: sourceOrderId });
    const sourceValidOk =
      sourceValidResponse.status >= 200 &&
      sourceValidResponse.status < 300 &&
      sourceTrackingAfter > sourceTrackingBefore &&
      sourceOrdersAfter > sourceOrdersBefore;
    checks.push(
      sourceValidOk
        ? makeCheck("source_token_valid_same_tenant", "PASS", "INFO", "source token válido criou tracking_event e order no mesmo tenant", {
            status: sourceValidResponse.status,
            tracking_delta: sourceTrackingAfter - sourceTrackingBefore,
            order_delta: sourceOrdersAfter - sourceOrdersBefore,
            sales_source_id: activeSource.sourceId,
          })
        : makeCheck("source_token_valid_same_tenant", "FAIL", "BLOQUEADOR_CRITICO", "source token válido não persistiu cadeia mínima", {
            status: sourceValidResponse.status,
            tracking_before: sourceTrackingBefore,
            tracking_after: sourceTrackingAfter,
            orders_before: sourceOrdersBefore,
            orders_after: sourceOrdersAfter,
            payload_preview: getPayloadPreview(sourceValidResponse.payload),
          })
    );

    const inactiveSource = await createSalesSource(actor.bearer, `Webhook Source Inactive ${Date.now()}`);
    sourceTokenShapes.push(getTokenShape(inactiveSource.token));
    await updateSalesSourceStatus(admin, { sourceId: inactiveSource.sourceId, status: "inactive" });
    const inactiveOrderId = `source-inactive-${trackingId}`;
    const inactiveTrackingBefore = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: inactiveOrderId });
    const inactiveOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: inactiveOrderId });
    const inactiveResponse = await postWebhookSaleLegacy(
      {
        tracking_id: trackingId,
        revenue: 88.1,
        currency: "BRL",
        external_order_id: inactiveOrderId,
      },
      { "x-origem-source-token": inactiveSource.token }
    );
    const inactiveTrackingAfter = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: inactiveOrderId });
    const inactiveOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: inactiveOrderId });
    const inactiveOk =
      (inactiveResponse.status === 401 || inactiveResponse.status === 403 || inactiveResponse.status === 409) &&
      inactiveTrackingAfter === inactiveTrackingBefore &&
      inactiveOrdersAfter === inactiveOrdersBefore;
    checks.push(
      inactiveOk
        ? makeCheck("source_token_inactive_no_writes", "PASS", "INFO", "source inactive rejeitada sem writes", { status: inactiveResponse.status })
        : makeCheck("source_token_inactive_no_writes", "FAIL", "BLOQUEADOR_CRITICO", "source inactive gerou write ou não foi rejeitada", {
            status: inactiveResponse.status,
            tracking_before: inactiveTrackingBefore,
            tracking_after: inactiveTrackingAfter,
            orders_before: inactiveOrdersBefore,
            orders_after: inactiveOrdersAfter,
            payload_preview: getPayloadPreview(inactiveResponse.payload),
          })
    );

    const revokedSource = await createSalesSource(actor.bearer, `Webhook Source Revoked ${Date.now()}`);
    sourceTokenShapes.push(getTokenShape(revokedSource.token));
    await updateSalesSourceStatus(admin, { sourceId: revokedSource.sourceId, status: "revoked" });
    const revokedOrderId = `source-revoked-${trackingId}`;
    const revokedTrackingBefore = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: revokedOrderId });
    const revokedOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: revokedOrderId });
    const revokedResponse = await postWebhookSaleLegacy(
      {
        tracking_id: trackingId,
        revenue: 89.1,
        currency: "BRL",
        external_order_id: revokedOrderId,
      },
      { "x-origem-source-token": revokedSource.token }
    );
    const revokedTrackingAfter = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: revokedOrderId });
    const revokedOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: revokedOrderId });
    const revokedOk =
      (revokedResponse.status === 401 || revokedResponse.status === 403 || revokedResponse.status === 409) &&
      revokedTrackingAfter === revokedTrackingBefore &&
      revokedOrdersAfter === revokedOrdersBefore;
    checks.push(
      revokedOk
        ? makeCheck("source_token_revoked_no_writes", "PASS", "INFO", "source revoked rejeitada sem writes", { status: revokedResponse.status })
        : makeCheck("source_token_revoked_no_writes", "FAIL", "BLOQUEADOR_CRITICO", "source revoked gerou write ou não foi rejeitada", {
            status: revokedResponse.status,
            tracking_before: revokedTrackingBefore,
            tracking_after: revokedTrackingAfter,
            orders_before: revokedOrdersBefore,
            orders_after: revokedOrdersAfter,
            payload_preview: getPayloadPreview(revokedResponse.payload),
          })
    );

    const mismatchSource = await createSalesSource(actor.bearer, `Webhook Source Mismatch ${Date.now()}`);
    sourceTokenShapes.push(getTokenShape(mismatchSource.token));
    const mismatchActor = await createSmokeActor(admin, anon);
    const mismatchSeed = await seedBaseData(admin, mismatchActor.tenantId);
    const mismatchTrackingId = await createRealTrackingId(mismatchSeed);
    const mismatchOrderId = `source-mismatch-${mismatchTrackingId}`;
    const mismatchTrackingBefore = await countRows(admin, "tracking_events", { tenant_id: mismatchSeed.tenantId, event_type: "sale", unique_external_id: mismatchOrderId });
    const mismatchOrdersBefore = await countRows(admin, "orders", { tenant_id: mismatchSeed.tenantId, order_id: mismatchOrderId });
    const mismatchAttributionBefore = await countRows(admin, "attribution_results", { tenant_id: mismatchSeed.tenantId });
    const mismatchResponse = await postWebhookSaleLegacy(
      {
        tracking_id: mismatchTrackingId,
        revenue: 91.1,
        currency: "BRL",
        external_order_id: mismatchOrderId,
      },
      { "x-origem-source-token": mismatchSource.token }
    );
    const mismatchTrackingAfter = await countRows(admin, "tracking_events", { tenant_id: mismatchSeed.tenantId, event_type: "sale", unique_external_id: mismatchOrderId });
    const mismatchOrdersAfter = await countRows(admin, "orders", { tenant_id: mismatchSeed.tenantId, order_id: mismatchOrderId });
    const mismatchAttributionAfter = await countRows(admin, "attribution_results", { tenant_id: mismatchSeed.tenantId });
    const mismatchOk =
      mismatchResponse.status === 403 &&
      mismatchTrackingAfter === mismatchTrackingBefore &&
      mismatchOrdersAfter === mismatchOrdersBefore &&
      mismatchAttributionAfter === mismatchAttributionBefore;
    checks.push(
      mismatchOk
        ? makeCheck("source_token_tenant_mismatch_no_writes", "PASS", "INFO", "tenant mismatch bloqueado sem writes", { status: mismatchResponse.status })
        : makeCheck("source_token_tenant_mismatch_no_writes", "FAIL", "BLOQUEADOR_CRITICO", "tenant mismatch gerou write ou não retornou 403", {
            status: mismatchResponse.status,
            tracking_before: mismatchTrackingBefore,
            tracking_after: mismatchTrackingAfter,
            orders_before: mismatchOrdersBefore,
            orders_after: mismatchOrdersAfter,
            attribution_before: mismatchAttributionBefore,
            attribution_after: mismatchAttributionAfter,
            payload_preview: getPayloadPreview(mismatchResponse.payload),
          })
    );

    const missingTrackingSource = await createSalesSource(actor.bearer, `Webhook Source Missing Tracking ${Date.now()}`);
    sourceTokenShapes.push(getTokenShape(missingTrackingSource.token));
    const missingSourceOrderId = `source-missing-tracking-${Date.now()}`;
    const missingSourceOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: missingSourceOrderId });
    const missingSourceResponse = await postWebhookSaleLegacy(
      {
        revenue: 77.7,
        currency: "BRL",
        external_order_id: missingSourceOrderId,
      },
      { "x-origem-source-token": missingTrackingSource.token }
    );
    const missingSourceOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: missingSourceOrderId });
    checks.push(
      missingSourceResponse.status === 400 && missingSourceOrdersAfter === missingSourceOrdersBefore
        ? makeCheck("source_token_valid_missing_tracking_id_no_order", "PASS", "INFO", "source token válido sem tracking_id rejeitado sem order", {
            status: missingSourceResponse.status,
          })
        : makeCheck("source_token_valid_missing_tracking_id_no_order", "FAIL", "BLOQUEADOR_CRITICO", "source token válido sem tracking_id criou order ou não foi rejeitado", {
            status: missingSourceResponse.status,
            orders_before: missingSourceOrdersBefore,
            orders_after: missingSourceOrdersAfter,
            payload_preview: getPayloadPreview(missingSourceResponse.payload),
          })
    );

    const sourceTokenReportText = JSON.stringify(sourceTokenShapes);
    const redacted =
      !sourceTokenShapes.some((shape) => shape.includes("_") && shape.length > 24) &&
      !sourceTokenReportText.includes(activeSource.token) &&
      !sourceTokenReportText.includes(inactiveSource.token) &&
      !sourceTokenReportText.includes(revokedSource.token) &&
      !sourceTokenReportText.includes(mismatchSource.token) &&
      !sourceTokenReportText.includes(missingTrackingSource.token);
    checks.push(
      redacted
        ? makeCheck("source_token_report_redacted", "PASS", "INFO", "relatório usa apenas shape mascarado", {
            token_shapes: sourceTokenShapes,
          })
        : makeCheck("source_token_report_redacted", "FAIL", "BLOQUEADOR_CRITICO", "relatório contém valor sensível completo", {
            token_shapes_count: sourceTokenShapes.length,
          })
    );
  }

  if (!env.hasShopifyEnv) {
    const shopifyKeys: SmokeCheckKey[] = ["shopify_valid_hmac_with_tracking_id", "shopify_duplicate_idempotent", "shopify_missing_tracking_id_no_order", "shopify_invalid_hmac_no_writes", "shopify_invalid_money_detected"];
    for (const key of shopifyKeys) checks.push(makeCheck(key, "SKIPPED_ENV", "WARNING", "env Shopify ausente", { missing_env: env.missingShopify }));
    return printReport(checks, { app_origin: APP_ORIGIN, tenant_id: seed.tenantId, tracking_id: trackingId, provider_order_id: providerOrderId, missing_shopify_env: env.missingShopify });
  }

  const tenantPreparation = await prepareTenantForShopify(admin, seed.tenantId);
  if (!tenantPreparation.ok) {
    const shopifyKeys: SmokeCheckKey[] = ["shopify_valid_hmac_with_tracking_id", "shopify_duplicate_idempotent", "shopify_missing_tracking_id_no_order", "shopify_invalid_hmac_no_writes", "shopify_invalid_money_detected"];
    for (const key of shopifyKeys) {
      checks.push(
        makeCheck(key, "NOT_EXECUTED", "WARNING", "checks Shopify não executados por conflito/preparo de tenant", {
          reason: tenantPreparation.reason,
        })
      );
    }
    return printReport(checks, {
      app_origin: APP_ORIGIN,
      tenant_id: seed.tenantId,
      tracking_id: trackingId,
      provider_order_id: providerOrderId,
      shopify_not_executed_reason: tenantPreparation.reason,
    });
  }

  const shopifyOrderId = `${Date.now()}1`;
  const shopifyOrderExternalId = expectedShopifyOrderKey(shopifyOrderId);
  const validRaw = buildShopifyPayload({ externalId: shopifyOrderId, totalPrice: "199.90", trackingId, tenantIdPoison: randomUUID() });
  const poisonTenant = (JSON.parse(validRaw) as { tenant_id: string }).tenant_id;
  const trackingBeforeValid = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: shopifyOrderExternalId });
  const ordersBeforeValid = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: shopifyOrderExternalId });
  const valid = await postWebhookSaleShopify(validRaw, { shopDomain: SMOKE_SHOPIFY_STORE_DOMAIN, secret: SMOKE_SHOPIFY_WEBHOOK_SECRET });
  const trackingAfterValid = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: shopifyOrderExternalId });
  const ordersAfterValid = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: shopifyOrderExternalId });
  const tenantPoisonCount = await countRows(admin, "tracking_events", { tenant_id: poisonTenant, event_type: "sale", unique_external_id: shopifyOrderExternalId });
  const poisonInfluenced = tenantPoisonCount > 0;
  checks.push(valid.status >= 200 && valid.status < 300 && trackingAfterValid > trackingBeforeValid && ordersAfterValid > ordersBeforeValid && !poisonInfluenced ? makeCheck("shopify_valid_hmac_with_tracking_id", "PASS", "INFO", "Shopify válido inseriu tracking_event e order", { status: valid.status, tracking_delta: trackingAfterValid - trackingBeforeValid, order_delta: ordersAfterValid - ordersBeforeValid }) : makeCheck("shopify_valid_hmac_with_tracking_id", "FAIL", poisonInfluenced ? "BLOQUEADOR_CRITICO" : "INFO", poisonInfluenced ? "payload tenant_id influenciou tenant real" : "Shopify válido sem persistência completa esperada", { status: valid.status, tracking_before: trackingBeforeValid, tracking_after: trackingAfterValid, order_before: ordersBeforeValid, order_after: ordersAfterValid, payload_preview: getPayloadPreview(valid.payload) }));

  const duplicateOrdersBefore = ordersAfterValid;
  const duplicateTrackBefore = trackingAfterValid;
  const duplicate = await postWebhookSaleShopify(validRaw, { shopDomain: SMOKE_SHOPIFY_STORE_DOMAIN, secret: SMOKE_SHOPIFY_WEBHOOK_SECRET });
  const duplicateOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: shopifyOrderExternalId });
  const duplicateTrackAfter = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: shopifyOrderExternalId });
  const orderDuplicated = duplicateOrdersAfter > duplicateOrdersBefore;
  const trackingDuplicated = duplicateTrackAfter > duplicateTrackBefore;
  checks.push(!orderDuplicated && !trackingDuplicated ? makeCheck("shopify_duplicate_idempotent", "PASS", "INFO", "Shopify idempotente", { status: duplicate.status, orders_before: duplicateOrdersBefore, orders_after: duplicateOrdersAfter, tracking_before: duplicateTrackBefore, tracking_after: duplicateTrackAfter }) : makeCheck("shopify_duplicate_idempotent", "FAIL", orderDuplicated ? "BLOQUEADOR_CRITICO" : "WARNING", orderDuplicated ? "duplicidade criou order duplicada" : "tracking_event duplicado; possível comportamento atual sem constraint", { status: duplicate.status, orders_before: duplicateOrdersBefore, orders_after: duplicateOrdersAfter, tracking_before: duplicateTrackBefore, tracking_after: duplicateTrackAfter }));

  const missingTrackingShopifyId = `${Date.now()}2`;
  const missingTrackingExternalId = expectedShopifyOrderKey(missingTrackingShopifyId);
  const missingTrackingRaw = buildShopifyPayload({ externalId: missingTrackingShopifyId, totalPrice: "99.90" });
  const missingOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: missingTrackingExternalId });
  const missingAttributionBefore = await countRows(admin, "attribution_results", { tenant_id: seed.tenantId });
  const missingTrackingResponse = await postWebhookSaleShopify(missingTrackingRaw, { shopDomain: SMOKE_SHOPIFY_STORE_DOMAIN, secret: SMOKE_SHOPIFY_WEBHOOK_SECRET });
  const missingOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: missingTrackingExternalId });
  const missingAttributionAfter = await countRows(admin, "attribution_results", { tenant_id: seed.tenantId });
  const createdOrderWithoutTracking = missingOrdersAfter > missingOrdersBefore;
  const createdAttrWithoutTracking = missingAttributionAfter > missingAttributionBefore;
  checks.push(!createdOrderWithoutTracking && !createdAttrWithoutTracking ? makeCheck("shopify_missing_tracking_id_no_order", "PASS", "INFO", "sem tracking_id não criou order/attribution", { status: missingTrackingResponse.status }) : makeCheck("shopify_missing_tracking_id_no_order", "FAIL", "BLOQUEADOR_CRITICO", createdOrderWithoutTracking ? "Shopify sem tracking_id criou order" : "Shopify sem tracking_id gerou attribution_result", { status: missingTrackingResponse.status, orders_before: missingOrdersBefore, orders_after: missingOrdersAfter, attribution_before: missingAttributionBefore, attribution_after: missingAttributionAfter }));

  const invalidShopifyId = `${Date.now()}3`;
  const invalidExternalId = expectedShopifyOrderKey(invalidShopifyId);
  const invalidHmacRaw = buildShopifyPayload({ externalId: invalidShopifyId, totalPrice: "149.90", trackingId });
  const invalidTrackingBefore = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: invalidExternalId });
  const invalidOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: invalidExternalId });
  const invalidAttrBefore = await countRows(admin, "attribution_results", { tenant_id: seed.tenantId });
  const invalidHmacResponse = await postWebhookSaleShopify(invalidHmacRaw, { shopDomain: SMOKE_SHOPIFY_STORE_DOMAIN, secret: SMOKE_SHOPIFY_WEBHOOK_SECRET, invalidHmac: true });
  const invalidTrackingAfter = await countRows(admin, "tracking_events", { tenant_id: seed.tenantId, event_type: "sale", unique_external_id: invalidExternalId });
  const invalidOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: invalidExternalId });
  const invalidAttrAfter = await countRows(admin, "attribution_results", { tenant_id: seed.tenantId });
  const invalidHasWrites = invalidTrackingAfter > invalidTrackingBefore || invalidOrdersAfter > invalidOrdersBefore || invalidAttrAfter > invalidAttrBefore;
  checks.push((invalidHmacResponse.status === 401 || invalidHmacResponse.status === 403 || invalidHmacResponse.status === 400) && !invalidHasWrites ? makeCheck("shopify_invalid_hmac_no_writes", "PASS", "INFO", "HMAC inválido rejeitado sem writes", { status: invalidHmacResponse.status }) : makeCheck("shopify_invalid_hmac_no_writes", "FAIL", "BLOQUEADOR_CRITICO", invalidHasWrites ? "HMAC inválido gerou write" : "HMAC inválido não foi rejeitado", { status: invalidHmacResponse.status, tracking_before: invalidTrackingBefore, tracking_after: invalidTrackingAfter, orders_before: invalidOrdersBefore, orders_after: invalidOrdersAfter, attribution_before: invalidAttrBefore, attribution_after: invalidAttrAfter, payload_preview: getPayloadPreview(invalidHmacResponse.payload) }));

  const invalidMoneyShopifyId = `${Date.now()}4`;
  const invalidMoneyExternalId = expectedShopifyOrderKey(invalidMoneyShopifyId);
  const invalidMoneyRaw = buildShopifyPayload({ externalId: invalidMoneyShopifyId, totalPrice: null, trackingId });
  const invalidMoneyOrdersBefore = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: invalidMoneyExternalId });
  const invalidMoneyResponse = await postWebhookSaleShopify(invalidMoneyRaw, { shopDomain: SMOKE_SHOPIFY_STORE_DOMAIN, secret: SMOKE_SHOPIFY_WEBHOOK_SECRET });
  const invalidMoneyOrderLookup = await admin.from("orders").select("id, revenue").eq("tenant_id", seed.tenantId).eq("order_id", invalidMoneyExternalId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const invalidMoneyOrdersAfter = await countRows(admin, "orders", { tenant_id: seed.tenantId, order_id: invalidMoneyExternalId });
  const revenueValue = invalidMoneyOrderLookup.data?.revenue;
  const persistedAsZero = invalidMoneyResponse.status >= 200 && invalidMoneyResponse.status < 300 && invalidMoneyOrdersAfter > invalidMoneyOrdersBefore && Number(revenueValue) === 0;
  checks.push(persistedAsZero ? makeCheck("shopify_invalid_money_detected", "FAIL", "BLOQUEADOR_CRITICO", "money inválido virou venda válida com revenue=0", { status: invalidMoneyResponse.status, orders_before: invalidMoneyOrdersBefore, orders_after: invalidMoneyOrdersAfter, persisted_revenue: revenueValue ?? null }) : makeCheck("shopify_invalid_money_detected", "PASS", "INFO", "money inválido não virou venda válida com revenue=0", { status: invalidMoneyResponse.status, orders_before: invalidMoneyOrdersBefore, orders_after: invalidMoneyOrdersAfter, persisted_revenue: revenueValue ?? null }));

  printReport(checks, {
    app_origin: APP_ORIGIN,
    tenant_id: seed.tenantId,
    ad_id: seed.adId,
    tracking_link_id: seed.trackingLinkId,
    tracking_id: trackingId,
    provider_order_id: providerOrderId,
    missing_shopify_env: env.missingShopify,
  });
}

function printReport(checks: SmokeCheck[], context: Record<string, unknown>) {
  const totals = {
    PASS: checks.filter((c) => c.status === "PASS").length,
    FAIL: checks.filter((c) => c.status === "FAIL").length,
    SKIPPED_ENV: checks.filter((c) => c.status === "SKIPPED_ENV").length,
    NOT_EXECUTED: checks.filter((c) => c.status === "NOT_EXECUTED").length,
  };
  const blockers = checks.filter((c) => c.status === "FAIL" && c.severity === "BLOQUEADOR_CRITICO");
  const failures = checks.filter((c) => c.status === "FAIL");
  const notExecuted = checks.filter((c) => c.status === "NOT_EXECUTED");
  const warnings = checks.filter((c) => c.severity === "WARNING" && c.status !== "PASS");
  const report = { ok: failures.length === 0 && notExecuted.length === 0, context, totals, blockers, warnings, checks };
  console.log(JSON.stringify(report, null, 2));
  console.log(`WEBHOOK_SALE_SMOKE_SUMMARY PASS=${totals.PASS} FAIL=${totals.FAIL} SKIPPED_ENV=${totals.SKIPPED_ENV} NOT_EXECUTED=${totals.NOT_EXECUTED} BLOCKERS=${blockers.length} WARNINGS=${warnings.length}`);
  if (failures.length > 0 || notExecuted.length > 0) process.exit(1);
}

run().catch((error) => {
  console.error(
    JSON.stringify(
      { ok: false, error: error instanceof Error ? error.message : "unknown_error" },
      null,
      2
    )
  );
  process.exit(1);
});
