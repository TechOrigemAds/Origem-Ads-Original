import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { enqueueMetaAdPlatformExports } from "@/lib/ad-exports/enqueue-meta";

type ResolveIdentityEdgeRow = {
  tenant_id: string | null;
  order_id: string | null;
  click_event_id: string | null;
  conversation_event_id: string | null;
  external_ad_id: string | null;
};

type DeterministicAttributionRow = {
  inserted: number | string | null;
  skipped: number | string | null;
};

type AttributionRevenueCandidateRow = {
  id: string | null;
  order_id: string | null;
  credit: number | string | null;
  attributed_revenue: number | string | null;
};

type OrderRevenueRow = {
  id: string | null;
  revenue?: number | string | null;
  order_value?: number | string | null;
};

type OrderTrackingRow = {
  id: string | null;
  tracking_id?: string | null;
};

export type AttributionPipelineResult = {
  resolved: number;
  inserted: number;
  skipped: number;
  trackingReconcileUpdated: number;
  reconcileUpdated: number;
  revenueResidualZeroCount: number;
  refreshed: boolean;
  refreshError: string | null;
};

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeTenantId(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const tenantId = value.trim();
  return tenantId.length > 0 ? tenantId : null;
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

async function log_pipeline_run(params: {
  supabase: SupabaseClient;
  tenantId: string | null;
  edgesCreated: number;
  ordersAttributed: number;
  skipped: number;
  trackingReconcileUpdated: number;
  reconcileUpdated: number;
  revenueResidualZeroCount: number;
  refreshed: boolean;
  refreshError: string | null;
  runtimeMs: number;
}): Promise<void> {
  const {
    supabase,
    tenantId,
    edgesCreated,
    ordersAttributed,
    skipped,
    trackingReconcileUpdated,
    reconcileUpdated,
    revenueResidualZeroCount,
    refreshed,
    refreshError,
    runtimeMs,
  } = params;

  const { error } = await supabase.from("pipeline_runs").insert({
    tenant_id: tenantId,
    edges_created: edgesCreated,
    orders_attributed: ordersAttributed,
    skipped,
    tracking_reconcile_updated: trackingReconcileUpdated,
    reconcile_updated: reconcileUpdated,
    revenue_residual_zero_count: revenueResidualZeroCount,
    refreshed,
    refresh_error: refreshError,
    runtime_ms: runtimeMs,
  });

  if (!error) {
    return;
  }

  if (isOptionalSchemaError(error as PostgrestError)) {
    console.warn("pipeline_runs logging skipped:", error.message);
    return;
  }

  console.warn("pipeline_runs logging failed:", error.message);
}

export async function resolve_identity_edges(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  limit?: number;
}): Promise<{ rows: ResolveIdentityEdgeRow[]; error: string | null }> {
  const { supabase } = params;

  const tenantId = normalizeTenantId(params.tenantId);
  const limit = getSafeLimit(params.limit);

  const { data, error } = await supabase.rpc("resolve_identity_edges", {
    p_tenant_id: tenantId,
    p_limit: limit,
  });

  if (error) {
    return { rows: [], error: error.message };
  }

  return {
    rows: (data ?? []) as ResolveIdentityEdgeRow[],
    error: null,
  };
}

export async function deterministic_attribution(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  limit?: number;
}): Promise<{ inserted: number; skipped: number; error: string | null }> {
  const { supabase } = params;

  const tenantId = normalizeTenantId(params.tenantId);
  const limit = getSafeLimit(params.limit);

  const { data, error } = await supabase.rpc("deterministic_attribution", {
    p_tenant_id: tenantId,
    p_limit: limit,
  });

  if (error) {
    return { inserted: 0, skipped: 0, error: error.message };
  }

  const row = ((data ?? []) as DeterministicAttributionRow[])[0] ?? null;

  return {
    inserted: toNumber(row?.inserted),
    skipped: toNumber(row?.skipped),
    error: null,
  };
}

async function fetchOrderRevenueMap(params: {
  supabase: SupabaseClient;
  orderIds: string[];
}): Promise<{ byOrderId: Map<string, number>; error: string | null }> {
  const { supabase, orderIds } = params;

  const selectAttempts = ["id,revenue,order_value", "id,revenue", "id,order_value", "id"];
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

    const byOrderId = new Map<string, number>();

    for (const row of ((data ?? []) as unknown as OrderRevenueRow[])) {
      const orderId = normalizeTenantId(row.id);
      if (!orderId) {
        continue;
      }

      byOrderId.set(orderId, toNumber(row.revenue ?? row.order_value ?? 0));
    }

    return { byOrderId, error: null };
  }

  return {
    byOrderId: new Map(),
    error: schemaError ?? "Unable to query orders revenue with supported schemas.",
  };
}

async function fetchOrderTrackingMap(params: {
  supabase: SupabaseClient;
  orderIds: string[];
}): Promise<{ byOrderId: Map<string, string>; error: string | null }> {
  const { supabase, orderIds } = params;

  const { data, error } = await supabase.from("orders").select("id,tracking_id").in("id", orderIds);

  if (error) {
    return { byOrderId: new Map(), error: error.message };
  }

  const byOrderId = new Map<string, string>();

  for (const row of ((data ?? []) as unknown as OrderTrackingRow[])) {
    const orderId = normalizeTenantId(row.id);
    const trackingId = normalizeTenantId(row.tracking_id);

    if (!orderId || !trackingId) {
      continue;
    }

    byOrderId.set(orderId, trackingId);
  }

  return { byOrderId, error: null };
}

export async function reconcile_attribution_tracking_ids(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  limit?: number;
}): Promise<{ updated: number; error: string | null }> {
  const { supabase } = params;
  const tenantId = normalizeTenantId(params.tenantId);
  const limit = getSafeLimit(params.limit);
  const candidateLimit = Math.max(200, Math.min(limit * 5, 5000));

  let query = supabase
    .from("attribution_results")
    .select("id,order_id,tracking_id")
    .is("tracking_id", null)
    .not("order_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(candidateLimit);

  if (tenantId) {
    query = query.eq("tenant_id", tenantId);
  }

  const { data, error } = await query;

  if (error) {
    return { updated: 0, error: error.message };
  }

  const candidates = (data ?? []) as Array<{
    id: string | null;
    order_id: string | null;
    tracking_id: string | null;
  }>;

  if (candidates.length === 0) {
    return { updated: 0, error: null };
  }

  const orderIds = Array.from(
    new Set(
      candidates
        .map((row) => normalizeTenantId(row.order_id))
        .filter((value): value is string => value !== null)
    )
  );

  if (orderIds.length === 0) {
    return { updated: 0, error: null };
  }

  const trackingMap = await fetchOrderTrackingMap({ supabase, orderIds });

  if (trackingMap.error) {
    return { updated: 0, error: trackingMap.error };
  }

  let updated = 0;

  for (const row of candidates) {
    const attributionId = normalizeTenantId(row.id);
    const orderId = normalizeTenantId(row.order_id);

    if (!attributionId || !orderId) {
      continue;
    }

    const nextTrackingId = trackingMap.byOrderId.get(orderId);
    if (!nextTrackingId) {
      continue;
    }

    const { error: updateError } = await supabase
      .from("attribution_results")
      .update({ tracking_id: nextTrackingId })
      .eq("id", attributionId);

    if (updateError) {
      return { updated, error: updateError.message };
    }

    updated += 1;
  }

  return { updated, error: null };
}

export async function reconcile_attributed_revenue(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
  limit?: number;
}): Promise<{ updated: number; error: string | null }> {
  const { supabase } = params;
  const tenantId = normalizeTenantId(params.tenantId);
  const limit = getSafeLimit(params.limit);
  const candidateLimit = Math.max(200, Math.min(limit * 5, 5000));

  let query = supabase
    .from("attribution_results")
    .select("id,order_id,credit,attributed_revenue")
    .eq("engine_type", "deterministic")
    .eq("attributed_revenue", 0)
    .not("order_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(candidateLimit);

  if (tenantId) {
    query = query.eq("tenant_id", tenantId);
  }

  const { data, error } = await query;

  if (error) {
    return { updated: 0, error: error.message };
  }

  const candidates = (data ?? []) as AttributionRevenueCandidateRow[];
  if (candidates.length === 0) {
    return { updated: 0, error: null };
  }

  const orderIds = Array.from(
    new Set(
      candidates
        .map((row) => normalizeTenantId(row.order_id))
        .filter((value): value is string => value !== null)
    )
  );

  if (orderIds.length === 0) {
    return { updated: 0, error: null };
  }

  const revenueMap = await fetchOrderRevenueMap({ supabase, orderIds });
  if (revenueMap.error) {
    return { updated: 0, error: revenueMap.error };
  }

  let updated = 0;

  for (const row of candidates) {
    const attributionId = normalizeTenantId(row.id);
    const orderId = normalizeTenantId(row.order_id);

    if (!attributionId || !orderId) {
      continue;
    }

    const orderRevenue = revenueMap.byOrderId.get(orderId) ?? 0;
    const credit = toNumber(row.credit ?? 1);
    const nextRevenue = roundMoney(orderRevenue * credit);

    if (nextRevenue <= 0) {
      continue;
    }

    const { error: updateError } = await supabase
      .from("attribution_results")
      .update({ attributed_revenue: nextRevenue })
      .eq("id", attributionId);

    if (updateError) {
      return { updated, error: updateError.message };
    }

    updated += 1;
  }

  return { updated, error: null };
}

async function countRevenueResidualZeroRows(params: {
  supabase: SupabaseClient;
  tenantId?: string | null;
}): Promise<{ count: number; error: string | null }> {
  const { supabase } = params;
  const tenantId = normalizeTenantId(params.tenantId);

  let query = supabase
    .from("attribution_results")
    .select("id", { count: "exact", head: true })
    .eq("engine_type", "deterministic")
    .not("order_id", "is", null)
    .eq("attributed_revenue", 0);

  if (tenantId) {
    query = query.eq("tenant_id", tenantId);
  }

  const { count, error } = await query;

  if (error) {
    return { count: 0, error: error.message };
  }

  return { count: Number(count ?? 0), error: null };
}

export async function refresh_ad_performance_mv(params: {
  supabase: SupabaseClient;
}): Promise<{ refreshed: boolean; error: string | null }> {
  const { supabase } = params;

  const firstAttempt = await supabase.rpc("refresh_ads_analytics_engine");

  if (!firstAttempt.error) {
    return { refreshed: true, error: null };
  }

  const secondAttempt = await supabase.rpc("refresh_analytics_views");

  if (!secondAttempt.error) {
    return { refreshed: true, error: null };
  }

  return {
    refreshed: false,
    error: `${firstAttempt.error.message} | ${secondAttempt.error.message}`,
  };
}

export async function run_attribution_pipeline(params?: {
  tenantId?: string | null;
  limit?: number;
  supabase?: SupabaseClient | null;
}): Promise<AttributionPipelineResult> {
  const supabase = params?.supabase ?? getSupabaseAdminClient();

  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const tenantId = normalizeTenantId(params?.tenantId);
  const limit = getSafeLimit(params?.limit);
  const startedAt = Date.now();

  console.info("attribution_pipeline_start", {
    tenantId,
    limit,
    revenue_source: "orders",
  });

  const resolved = await resolve_identity_edges({
    supabase,
    tenantId,
    limit,
  });

  if (resolved.error) {
    throw new Error(`resolve_identity_edges failed: ${resolved.error}`);
  }

  const attributed = await deterministic_attribution({
    supabase,
    tenantId,
    limit,
  });

  if (attributed.error) {
    throw new Error(`deterministic_attribution failed: ${attributed.error}`);
  }

  let refreshed = false;
  let refreshError: string | null = null;
  let trackingReconcileUpdated = 0;
  let reconcileUpdated = 0;
  let revenueResidualZeroCount = 0;

  const trackingReconcileResult = await reconcile_attribution_tracking_ids({
    supabase,
    tenantId,
    limit,
  });

  if (trackingReconcileResult.error) {
    throw new Error(`reconcile_attribution_tracking_ids failed: ${trackingReconcileResult.error}`);
  }

  trackingReconcileUpdated = trackingReconcileResult.updated;
  console.info("attribution_tracking_reconcile_result", {
    tenantId,
    inserted: attributed.inserted,
    updated: trackingReconcileUpdated,
  });

  const reconcileResult = await reconcile_attributed_revenue({
    supabase,
    tenantId,
    limit,
  });

  if (reconcileResult.error) {
    throw new Error(`reconcile_attributed_revenue failed: ${reconcileResult.error}`);
  }

  reconcileUpdated = reconcileResult.updated;
  console.info("attribution_revenue_reconcile_result", {
    tenantId,
    inserted: attributed.inserted,
    updated: reconcileUpdated,
  });

  const residualCountResult = await countRevenueResidualZeroRows({
    supabase,
    tenantId,
  });

  if (residualCountResult.error) {
    console.warn("attribution_revenue_residual_zero_count_failed", {
      tenantId,
      error: residualCountResult.error,
    });
  } else {
    revenueResidualZeroCount = residualCountResult.count;
  }

  if (revenueResidualZeroCount > 0) {
    console.warn("attribution_revenue_residual_zero_rows", {
      tenantId,
      revenueResidualZeroCount,
    });
  }

  const hasMeaningfulUpdates =
    attributed.inserted > 0 ||
    trackingReconcileUpdated > 0 ||
    reconcileUpdated > 0;

  if (hasMeaningfulUpdates) {
    const queueResult = await enqueueMetaAdPlatformExports({
      supabase,
      tenantId,
      limit,
    });

    console.info("meta_ad_platform_exports_queue_result", {
      tenantId,
      created: queueResult.created,
      duplicates: queueResult.duplicates,
      skipped: queueResult.skipped,
      errors: queueResult.errors,
    });

    const refreshResult = await refresh_ad_performance_mv({ supabase });
    refreshed = refreshResult.refreshed;
    refreshError = refreshResult.error;
    console.info("attribution_refresh_result", {
      tenantId,
      refreshed,
      refreshError,
    });
  }

  await log_pipeline_run({
    supabase,
    tenantId,
    edgesCreated: resolved.rows.length,
    ordersAttributed: attributed.inserted,
    skipped: attributed.skipped,
    trackingReconcileUpdated,
    reconcileUpdated,
    revenueResidualZeroCount,
    refreshed,
    refreshError,
    runtimeMs: Date.now() - startedAt,
  });

  console.info("attribution_pipeline_summary", {
    tenantId,
    resolved: resolved.rows.length,
    inserted: attributed.inserted,
    skipped: attributed.skipped,
    trackingReconcileUpdated,
    reconcileUpdated,
    revenueResidualZeroCount,
    refreshed,
    refreshError,
  });

  return {
    resolved: resolved.rows.length,
    inserted: attributed.inserted,
    skipped: attributed.skipped,
    trackingReconcileUpdated,
    reconcileUpdated,
    revenueResidualZeroCount,
    refreshed,
    refreshError,
  };
}