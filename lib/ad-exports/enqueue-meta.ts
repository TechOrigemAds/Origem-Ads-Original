import { createHash } from "node:crypto";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { createAdPlatformExport } from "@/lib/ad-exports/repository";

type AttributionExportCandidateRow = {
  id: string | null;
  tenant_id: string | null;
  order_id: string | null;
  tracking_id?: string | null;
  attributed_revenue?: number | string | null;
  created_at?: string | null;
};

type OrderExportContextRow = {
  id: string | null;
  tracking_id?: string | null;
  created_at?: string | null;
  revenue?: number | string | null;
  order_value?: number | string | null;
};

type OrderExportContext = {
  orderId: string;
  trackingId: string | null;
  value: number;
  createdAt: string;
};

type TrackingSessionRow = {
  tracking_id?: string | null;
  ad_id?: string | null;
  created_at?: string | null;
};

type TrackingLinkChannelRow = {
  ad_id?: string | null;
  channel?: string | null;
  created_at?: string | null;
};

type SalesCurrencyRow = {
  tracking_id?: string | null;
  currency?: string | null;
  created_at?: string | null;
};

type SalesMetadataRow = {
  tracking_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
};

type TrackingEventCurrencyRow = {
  tracking_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
};

type TrackingEventIdentifierRow = {
  tracking_id?: string | null;
  metadata?: Record<string, unknown> | null;
  raw_payload?: Record<string, unknown> | null;
  created_at?: string | null;
};

type MetaUserData = {
  em?: string;
  ph?: string;
};

export type EnqueueMetaAdPlatformExportsResult = {
  created: number;
  duplicates: number;
  skipped: number;
  errors: number;
};

const DEFAULT_META_EVENT_SOURCE_URL = "https://origemads.com.br/teste-capi";
const IDENTIFIER_NESTED_KEYS = [
  "customer",
  "buyer",
  "contact",
  "client",
  "cliente",
  "consumer",
  "billing_address",
  "shipping_address",
  "billing",
  "shipping",
  "payload",
  "raw_payload",
  "metadata",
] as const;

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeText(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function normalizeTenantId(value: string | null | undefined): string | null {
  return normalizeText(value);
}

function normalizeCurrency(value: string | null | undefined): string | null {
  const normalized = normalizeText(value);
  return normalized ? normalized.toUpperCase() : null;
}

function getSafeLimit(value: number | null | undefined): number {
  const parsed = Number(value ?? 1000);

  if (!Number.isFinite(parsed)) {
    return 1000;
  }

  return Math.max(1, Math.min(5000, Math.trunc(parsed)));
}

function isOptionalSchemaError(error: PostgrestError | null): boolean {
  const code = (error?.code ?? "").toUpperCase();

  if (code === "42P01" || code === "42703" || code === "PGRST204") {
    return true;
  }

  const message = `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();

  return (
    message.includes("does not exist") ||
    message.includes("relation") ||
    message.includes("column")
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function isSha256Hex(value: string): boolean {
  return /^[a-f0-9]{64}$/i.test(value.trim());
}

function normalizeEmailHash(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  if (isSha256Hex(normalized)) {
    return normalized;
  }

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  if (!isEmail) {
    return null;
  }

  return createHash("sha256").update(normalized).digest("hex");
}

function normalizePhoneHash(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  if (isSha256Hex(normalized)) {
    return normalized;
  }

  let digits = normalized.replace(/\D+/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return createHash("sha256").update(digits).digest("hex");
}

function extractCurrencyFromMetadata(
  metadata: Record<string, unknown> | null | undefined
): string | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }

  const direct = metadata.currency;
  if (typeof direct === "string") {
    return normalizeCurrency(direct);
  }

  return null;
}

function normalizeChannelToPlatform(value: string | null | undefined): "meta" | "google" | null {
  const normalized = normalizeText(value)?.toLowerCase();

  if (!normalized) {
    return null;
  }

  if (["meta", "facebook", "facebook_ads", "meta_ads", "instagram"].includes(normalized)) {
    return "meta";
  }

  if (["google", "google_ads", "googleads"].includes(normalized)) {
    return "google";
  }

  return null;
}

function getMetaEventSourceUrl(): string {
  const explicit =
    normalizeText(process.env.META_EVENT_SOURCE_URL) ??
    normalizeText(process.env.NEXT_PUBLIC_APP_URL) ??
    normalizeText(process.env.APP_URL);

  if (!explicit) {
    return DEFAULT_META_EVENT_SOURCE_URL;
  }

  return explicit.endsWith("/") ? `${explicit}teste-capi` : `${explicit}/teste-capi`;
}

function buildMetaPayloadHash(params: {
  tenantId: string;
  orderId: string;
  trackingId: string | null;
  attributionResultId: string;
  value: number;
  currency: string;
  userData: MetaUserData;
}): string {
  const raw = JSON.stringify({
    tenant_id: params.tenantId,
    order_id: params.orderId,
    tracking_id: params.trackingId,
    attribution_result_id: params.attributionResultId,
    platform: "meta",
    value: params.value,
    currency: params.currency,
    em: params.userData.em ?? null,
    ph: params.userData.ph ?? null,
  });

  return createHash("sha256").update(raw).digest("hex");
}

function extractIdentifierFromUnknown(
  value: unknown,
  directKeys: readonly string[],
  normalizer: (value: unknown) => string | null,
  depth = 0
): string | null {
  if (depth > 5 || value == null) {
    return null;
  }

  if (typeof value === "string") {
    return normalizer(value);
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const candidate = extractIdentifierFromUnknown(item, directKeys, normalizer, depth + 1);
      if (candidate) {
        return candidate;
      }
    }

    return null;
  }

  const record = asRecord(value);
  if (!record) {
    return null;
  }

  for (const key of directKeys) {
    const direct = extractIdentifierFromUnknown(record[key], directKeys, normalizer, depth + 1);
    if (direct) {
      return direct;
    }
  }

  for (const key of IDENTIFIER_NESTED_KEYS) {
    const nested = extractIdentifierFromUnknown(record[key], directKeys, normalizer, depth + 1);
    if (nested) {
      return nested;
    }
  }

  for (const nestedValue of Object.values(record)) {
    const nested = extractIdentifierFromUnknown(nestedValue, directKeys, normalizer, depth + 1);
    if (nested) {
      return nested;
    }
  }

  return null;
}

function extractEmailHashFromUnknown(value: unknown): string | null {
  return extractIdentifierFromUnknown(
    value,
    [
      "em",
      "email",
      "customer_email",
      "buyer_email",
      "contact_email",
      "email_address",
      "mail",
    ],
    normalizeEmailHash
  );
}

function extractPhoneHashFromUnknown(value: unknown): string | null {
  return extractIdentifierFromUnknown(
    value,
    [
      "ph",
      "phone",
      "phone_number",
      "customer_phone",
      "buyer_phone",
      "contact_phone",
      "mobile",
      "mobile_phone",
      "cellphone",
      "telefone",
      "telefone_cliente",
      "celular",
      "whatsapp",
      "whatsapp_number",
      "whatsapp_phone",
      "msisdn",
    ],
    normalizePhoneHash
  );
}

async function fetchAttributionExportCandidates(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  limit?: number;
}): Promise<{ rows: AttributionExportCandidateRow[]; error: string | null }> {
  const { supabase } = params;
  const tenantId = normalizeTenantId(params.tenantId);
  const limit = Math.max(50, Math.min(getSafeLimit(params.limit) * 5, 5000));

  let query = supabase
    .from("attribution_results")
    .select("id,tenant_id,order_id,tracking_id,attributed_revenue,created_at")
    .eq("engine_type", "deterministic")
    .not("order_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (tenantId) {
    query = query.eq("tenant_id", tenantId);
  }

  const { data, error } = await query;

  if (error) {
    return { rows: [], error: error.message };
  }

  return {
    rows: (data ?? []) as AttributionExportCandidateRow[],
    error: null,
  };
}

async function fetchOrderExportContextMap(params: {
  supabase: SupabaseClient;
  orderIds: string[];
}): Promise<{ byOrderId: Map<string, OrderExportContext>; error: string | null }> {
  const { supabase, orderIds } = params;
  const selectAttempts = [
    "id,tracking_id,created_at,revenue,order_value",
    "id,tracking_id,created_at,revenue",
    "id,tracking_id,created_at,order_value",
    "id,tracking_id,created_at",
  ];

  let schemaError: string | null = null;

  for (const select of selectAttempts) {
    const { data, error } = await supabase.from("orders").select(select).in("id", orderIds);

    if (error) {
      if (isOptionalSchemaError(error as PostgrestError)) {
        schemaError = error.message;
        continue;
      }

      return { byOrderId: new Map(), error: error.message };
    }

    const byOrderId = new Map<string, OrderExportContext>();

    for (const row of ((data ?? []) as unknown as OrderExportContextRow[])) {
      const orderId = normalizeTenantId(row.id);

      if (!orderId) {
        continue;
      }

      byOrderId.set(orderId, {
        orderId,
        trackingId: normalizeTenantId(row.tracking_id),
        value: roundMoney(toNumber(row.revenue ?? row.order_value ?? 0)),
        createdAt: normalizeText(row.created_at) ?? new Date().toISOString(),
      });
    }

    return { byOrderId, error: null };
  }

  return {
    byOrderId: new Map(),
    error: schemaError ?? "Unable to query orders export context with supported schemas.",
  };
}

async function fetchTrackingSessionAdMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const { data, error } = await supabase
    .from("tracking_sessions")
    .select("tracking_id,ad_id,created_at")
    .in("tracking_id", trackingIds)
    .order("created_at", { ascending: false });

  if (error) {
    if (isOptionalSchemaError(error as PostgrestError)) {
      return { byTrackingId: new Map(), error: null };
    }

    return { byTrackingId: new Map(), error: error.message };
  }

  const byTrackingId = new Map<string, string>();

  for (const row of ((data ?? []) as unknown as TrackingSessionRow[])) {
    const trackingId = normalizeTenantId(row.tracking_id);
    const adId = normalizeTenantId(row.ad_id);

    if (!trackingId || !adId || byTrackingId.has(trackingId)) {
      continue;
    }

    byTrackingId.set(trackingId, adId);
  }

  return { byTrackingId, error: null };
}

async function fetchTrackingLinkPlatformByAdMap(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  adIds: string[];
}): Promise<{ byAdId: Map<string, "meta" | "google">; error: string | null }> {
  const { supabase, adIds } = params;
  const tenantId = normalizeTenantId(params.tenantId);

  if (adIds.length === 0) {
    return { byAdId: new Map(), error: null };
  }

  let query = supabase
    .from("tracking_links")
    .select("ad_id,channel,created_at")
    .in("ad_id", adIds)
    .order("created_at", { ascending: false });

  if (tenantId) {
    query = query.eq("tenant_id", tenantId);
  }

  const { data, error } = await query;

  if (error) {
    if (isOptionalSchemaError(error as PostgrestError)) {
      return { byAdId: new Map(), error: null };
    }

    return { byAdId: new Map(), error: error.message };
  }

  const byAdId = new Map<string, "meta" | "google">();

  for (const row of ((data ?? []) as unknown as TrackingLinkChannelRow[])) {
    const adId = normalizeTenantId(row.ad_id);
    const platform = normalizeChannelToPlatform(row.channel);

    if (!adId || !platform || byAdId.has(adId)) {
      continue;
    }

    byAdId.set(adId, platform);
  }

  return { byAdId, error: null };
}

async function fetchSalesCurrencyMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const { data, error } = await supabase
    .from("sales")
    .select("tracking_id,currency,created_at")
    .in("tracking_id", trackingIds)
    .order("created_at", { ascending: false });

  if (error) {
    if (isOptionalSchemaError(error as PostgrestError)) {
      return { byTrackingId: new Map(), error: null };
    }

    return { byTrackingId: new Map(), error: error.message };
  }

  const byTrackingId = new Map<string, string>();

  for (const row of ((data ?? []) as unknown as SalesCurrencyRow[])) {
    const trackingId = normalizeTenantId(row.tracking_id);
    const currency = normalizeCurrency(row.currency);

    if (!trackingId || !currency || byTrackingId.has(trackingId)) {
      continue;
    }

    byTrackingId.set(trackingId, currency);
  }

  return { byTrackingId, error: null };
}

async function fetchSalesEmailMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const selectAttempts = ["tracking_id,metadata,created_at", "tracking_id,created_at"];

  let schemaError: string | null = null;

  for (const select of selectAttempts) {
    const { data, error } = await supabase
      .from("sales")
      .select(select)
      .in("tracking_id", trackingIds)
      .order("created_at", { ascending: false });

    if (error) {
      if (isOptionalSchemaError(error as PostgrestError)) {
        schemaError = error.message;
        continue;
      }

      return { byTrackingId: new Map(), error: error.message };
    }

    const byTrackingId = new Map<string, string>();

    for (const row of ((data ?? []) as unknown as SalesMetadataRow[])) {
      const trackingId = normalizeTenantId(row.tracking_id);
      const emailHash = extractEmailHashFromUnknown(row.metadata);

      if (!trackingId || !emailHash || byTrackingId.has(trackingId)) {
        continue;
      }

      byTrackingId.set(trackingId, emailHash);
    }

    return { byTrackingId, error: null };
  }

  return {
    byTrackingId: new Map(),
    error: schemaError,
  };
}

async function fetchSalesPhoneMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const selectAttempts = ["tracking_id,metadata,created_at", "tracking_id,created_at"];

  let schemaError: string | null = null;

  for (const select of selectAttempts) {
    const { data, error } = await supabase
      .from("sales")
      .select(select)
      .in("tracking_id", trackingIds)
      .order("created_at", { ascending: false });

    if (error) {
      if (isOptionalSchemaError(error as PostgrestError)) {
        schemaError = error.message;
        continue;
      }

      return { byTrackingId: new Map(), error: error.message };
    }

    const byTrackingId = new Map<string, string>();

    for (const row of ((data ?? []) as unknown as SalesMetadataRow[])) {
      const trackingId = normalizeTenantId(row.tracking_id);
      const phoneHash = extractPhoneHashFromUnknown(row.metadata);

      if (!trackingId || !phoneHash || byTrackingId.has(trackingId)) {
        continue;
      }

      byTrackingId.set(trackingId, phoneHash);
    }

    return { byTrackingId, error: null };
  }

  return {
    byTrackingId: new Map(),
    error: schemaError,
  };
}

async function fetchTrackingEventCurrencyMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const { data, error } = await supabase
    .from("tracking_events")
    .select("tracking_id,metadata,created_at")
    .eq("event_type", "sale")
    .in("tracking_id", trackingIds)
    .order("created_at", { ascending: false });

  if (error) {
    if (isOptionalSchemaError(error as PostgrestError)) {
      return { byTrackingId: new Map(), error: null };
    }

    return { byTrackingId: new Map(), error: error.message };
  }

  const byTrackingId = new Map<string, string>();

  for (const row of ((data ?? []) as unknown as TrackingEventCurrencyRow[])) {
    const trackingId = normalizeTenantId(row.tracking_id);
    const currency = extractCurrencyFromMetadata(row.metadata);

    if (!trackingId || !currency || byTrackingId.has(trackingId)) {
      continue;
    }

    byTrackingId.set(trackingId, currency);
  }

  return { byTrackingId, error: null };
}

async function fetchTrackingEventEmailMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const selectAttempts = [
    "tracking_id,metadata,raw_payload,created_at",
    "tracking_id,metadata,created_at",
  ];

  let schemaError: string | null = null;

  for (const select of selectAttempts) {
    const { data, error } = await supabase
      .from("tracking_events")
      .select(select)
      .eq("event_type", "sale")
      .in("tracking_id", trackingIds)
      .order("created_at", { ascending: false });

    if (error) {
      if (isOptionalSchemaError(error as PostgrestError)) {
        schemaError = error.message;
        continue;
      }

      return { byTrackingId: new Map(), error: error.message };
    }

    const byTrackingId = new Map<string, string>();

    for (const row of ((data ?? []) as unknown as TrackingEventIdentifierRow[])) {
      const trackingId = normalizeTenantId(row.tracking_id);
      const emailHash =
        extractEmailHashFromUnknown(row.metadata) ??
        extractEmailHashFromUnknown(row.raw_payload);

      if (!trackingId || !emailHash || byTrackingId.has(trackingId)) {
        continue;
      }

      byTrackingId.set(trackingId, emailHash);
    }

    return { byTrackingId, error: null };
  }

  return {
    byTrackingId: new Map(),
    error: schemaError,
  };
}

async function fetchTrackingEventPhoneMap(params: {
  supabase: SupabaseClient;
  trackingIds: string[];
}): Promise<{ byTrackingId: Map<string, string>; error: string | null }> {
  const { supabase, trackingIds } = params;

  if (trackingIds.length === 0) {
    return { byTrackingId: new Map(), error: null };
  }

  const selectAttempts = [
    "tracking_id,metadata,raw_payload,created_at",
    "tracking_id,metadata,created_at",
  ];

  let schemaError: string | null = null;

  for (const select of selectAttempts) {
    const { data, error } = await supabase
      .from("tracking_events")
      .select(select)
      .eq("event_type", "sale")
      .in("tracking_id", trackingIds)
      .order("created_at", { ascending: false });

    if (error) {
      if (isOptionalSchemaError(error as PostgrestError)) {
        schemaError = error.message;
        continue;
      }

      return { byTrackingId: new Map(), error: error.message };
    }

    const byTrackingId = new Map<string, string>();

    for (const row of ((data ?? []) as unknown as TrackingEventIdentifierRow[])) {
      const trackingId = normalizeTenantId(row.tracking_id);
      const phoneHash =
        extractPhoneHashFromUnknown(row.metadata) ??
        extractPhoneHashFromUnknown(row.raw_payload);

      if (!trackingId || !phoneHash || byTrackingId.has(trackingId)) {
        continue;
      }

      byTrackingId.set(trackingId, phoneHash);
    }

    return { byTrackingId, error: null };
  }

  return {
    byTrackingId: new Map(),
    error: schemaError,
  };
}

export async function enqueueMetaAdPlatformExports(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  limit?: number;
}): Promise<EnqueueMetaAdPlatformExportsResult> {
  const { supabase } = params;
  const tenantId = normalizeTenantId(params.tenantId);

  const candidateResult = await fetchAttributionExportCandidates({
    supabase,
    tenantId,
    limit: params.limit,
  });

  if (candidateResult.error) {
    console.warn("meta_ad_platform_exports_candidates_failed", {
      tenantId,
      error: candidateResult.error,
    });

    return {
      created: 0,
      duplicates: 0,
      skipped: 0,
      errors: 1,
    };
  }

  if (candidateResult.rows.length === 0) {
    return {
      created: 0,
      duplicates: 0,
      skipped: 0,
      errors: 0,
    };
  }

  const orderIds = Array.from(
    new Set(
      candidateResult.rows
        .map((row) => normalizeTenantId(row.order_id))
        .filter((value): value is string => value !== null)
    )
  );

  if (orderIds.length === 0) {
    return {
      created: 0,
      duplicates: 0,
      skipped: candidateResult.rows.length,
      errors: 0,
    };
  }

  const orderContextResult = await fetchOrderExportContextMap({
    supabase,
    orderIds,
  });

  if (orderContextResult.error) {
    console.warn("meta_ad_platform_exports_order_context_failed", {
      tenantId,
      error: orderContextResult.error,
    });

    return {
      created: 0,
      duplicates: 0,
      skipped: 0,
      errors: 1,
    };
  }

  const trackingIds = Array.from(
    new Set(
      Array.from(orderContextResult.byOrderId.values())
        .map((row) => row.trackingId)
        .filter((value): value is string => value !== null)
    )
  );

  const trackingSessionResult = await fetchTrackingSessionAdMap({
    supabase,
    trackingIds,
  });

  if (trackingSessionResult.error) {
    console.warn("meta_ad_platform_exports_tracking_sessions_failed", {
      tenantId,
      error: trackingSessionResult.error,
    });
  }

  const adIds = Array.from(
    new Set(Array.from(trackingSessionResult.byTrackingId.values()))
  );

  const platformMapResult = await fetchTrackingLinkPlatformByAdMap({
    supabase,
    tenantId,
    adIds,
  });

  if (platformMapResult.error) {
    console.warn("meta_ad_platform_exports_tracking_links_failed", {
      tenantId,
      error: platformMapResult.error,
    });
  }

  const salesCurrencyResult = await fetchSalesCurrencyMap({
    supabase,
    trackingIds,
  });

  if (salesCurrencyResult.error) {
    console.warn("meta_ad_platform_exports_sales_currency_failed", {
      tenantId,
      error: salesCurrencyResult.error,
    });
  }

  const trackingEventCurrencyResult = await fetchTrackingEventCurrencyMap({
    supabase,
    trackingIds,
  });

  if (trackingEventCurrencyResult.error) {
    console.warn("meta_ad_platform_exports_tracking_event_currency_failed", {
      tenantId,
      error: trackingEventCurrencyResult.error,
    });
  }

  const trackingEventEmailResult = await fetchTrackingEventEmailMap({
    supabase,
    trackingIds,
  });

  if (trackingEventEmailResult.error) {
    console.warn("meta_ad_platform_exports_tracking_event_email_failed", {
      tenantId,
      error: trackingEventEmailResult.error,
    });
  }

  const salesEmailResult = await fetchSalesEmailMap({
    supabase,
    trackingIds,
  });

  if (salesEmailResult.error) {
    console.warn("meta_ad_platform_exports_sales_email_failed", {
      tenantId,
      error: salesEmailResult.error,
    });
  }

  const trackingEventPhoneResult = await fetchTrackingEventPhoneMap({
    supabase,
    trackingIds,
  });

  if (trackingEventPhoneResult.error) {
    console.warn("meta_ad_platform_exports_tracking_event_phone_failed", {
      tenantId,
      error: trackingEventPhoneResult.error,
    });
  }

  const salesPhoneResult = await fetchSalesPhoneMap({
    supabase,
    trackingIds,
  });

  if (salesPhoneResult.error) {
    console.warn("meta_ad_platform_exports_sales_phone_failed", {
      tenantId,
      error: salesPhoneResult.error,
    });
  }

  let created = 0;
  let duplicates = 0;
  let skipped = 0;
  let errors = 0;

  for (const candidate of candidateResult.rows) {
    const attributionResultId = normalizeTenantId(candidate.id);
    const candidateTenantId = normalizeTenantId(candidate.tenant_id);
    const orderId = normalizeTenantId(candidate.order_id);

    if (!attributionResultId || !candidateTenantId || !orderId) {
      skipped += 1;
      continue;
    }

    const orderContext = orderContextResult.byOrderId.get(orderId);

    if (!orderContext) {
      skipped += 1;
      continue;
    }

    const trackingId =
      normalizeTenantId(candidate.tracking_id) ?? orderContext.trackingId;

    if (!trackingId) {
      skipped += 1;
      continue;
    }

    const adId = trackingSessionResult.byTrackingId.get(trackingId) ?? null;
    const platform = adId ? platformMapResult.byAdId.get(adId) ?? null : null;

    if (platform !== "meta") {
      skipped += 1;
      continue;
    }

    const currency =
      salesCurrencyResult.byTrackingId.get(trackingId) ??
      trackingEventCurrencyResult.byTrackingId.get(trackingId) ??
      null;

    if (!currency) {
      console.warn("meta_ad_platform_exports_currency_missing", {
        tenantId: candidateTenantId,
        orderId,
        trackingId,
        attributionResultId,
      });
      skipped += 1;
      continue;
    }

    const emailHash =
      trackingEventEmailResult.byTrackingId.get(trackingId) ??
      salesEmailResult.byTrackingId.get(trackingId) ??
      null;

    const phoneHash =
      trackingEventPhoneResult.byTrackingId.get(trackingId) ??
      salesPhoneResult.byTrackingId.get(trackingId) ??
      null;

    if (!emailHash && !phoneHash) {
      console.warn("meta_ad_platform_exports_identifiers_missing", {
        tenantId: candidateTenantId,
        orderId,
        trackingId,
        attributionResultId,
      });
      skipped += 1;
      continue;
    }

    const candidateRevenue = roundMoney(toNumber(candidate.attributed_revenue));
    const value = candidateRevenue > 0 ? candidateRevenue : orderContext.value;

    if (value <= 0) {
      skipped += 1;
      continue;
    }

    const userData: MetaUserData = {
      ...(emailHash ? { em: emailHash } : {}),
      ...(phoneHash ? { ph: phoneHash } : {}),
    };

    const payloadJson = {
      event_name: "Purchase",
      event_time: normalizeText(candidate.created_at) ?? orderContext.createdAt,
      event_id: `oae:${candidateTenantId}:${orderId}:meta`,
      action_source: "website",
      event_source_url: getMetaEventSourceUrl(),
      user_data: userData,
      custom_data: {
        value,
        currency,
        order_id: orderId,
        tracking_id: trackingId,
      },
    };

    const createResult = await createAdPlatformExport({
      supabase,
      tenantId: candidateTenantId,
      platform: "meta",
      orderId,
      trackingId,
      attributionResultId,
      status: "pending",
      payloadJson,
      payloadHash: buildMetaPayloadHash({
        tenantId: candidateTenantId,
        orderId,
        trackingId,
        attributionResultId,
        value,
        currency,
        userData,
      }),
    });

    if (createResult.error) {
      console.warn("meta_ad_platform_exports_create_failed", {
        tenantId: candidateTenantId,
        orderId,
        attributionResultId,
        error: createResult.error,
      });
      errors += 1;
      continue;
    }

    if (createResult.duplicate) {
      duplicates += 1;
      continue;
    }

    created += 1;
  }

  return {
    created,
    duplicates,
    skipped,
    errors,
  };
}