import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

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

export type AttributionPipelineResult = {
  resolved: number;
  inserted: number;
  skipped: number;
  refreshed: boolean;
  refreshError: string | null;
};

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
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
  runtimeMs: number;
}): Promise<void> {
  const { supabase, tenantId, edgesCreated, ordersAttributed, runtimeMs } = params;

  const { error } = await supabase.from("pipeline_runs").insert({
    tenant_id: tenantId,
    edges_created: edgesCreated,
    orders_attributed: ordersAttributed,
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

  if (attributed.inserted > 0) {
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
    runtimeMs: Date.now() - startedAt,
  });

  return {
    resolved: resolved.rows.length,
    inserted: attributed.inserted,
    skipped: attributed.skipped,
    refreshed,
    refreshError,
  };
}
