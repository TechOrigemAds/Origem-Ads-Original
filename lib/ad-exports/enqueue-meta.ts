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

type TrackingEventCurrencyRow = {
  tracking_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
};

export type EnqueueMetaAdPlatformExportsResult = {
  created: number;
  duplicates: number;
  skipped: number;
  errors: number;
};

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

function buildMetaPayloadHash(params: {
  tenantId: string;
  orderId: string;
  trackingId: string | null;
  attributionResultId: string;
  value: number;
  currency: string;
}): string {
  const raw = JSON.stringify({
    tenant_id: params.tenantId,
    order_id: params.orderId,
    tracking_id: params.trackingId,
    attribution_result_id: params.attributionResultId,
    platform: "meta",
    value: params.value,
    currency: params.currency,
  });

  return createHash("sha256").update(raw).digest("hex");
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

  const adIds = Array.from(new Set(Array.from(trackingSessionResult.byTrackingId.values())));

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

    const candidateRevenue = roundMoney(toNumber(candidate.attributed_revenue));
    const value = candidateRevenue > 0 ? candidateRevenue : orderContext.value;

    if (value <= 0) {
      skipped += 1;
      continue;
    }

    const payloadJson = {
      event_name: "Purchase",
      event_time: normalizeText(candidate.created_at) ?? orderContext.createdAt,
      event_id: `oae:${candidateTenantId}:${orderId}:meta`,
      action_source: "system_generated",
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