// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type DeterministicAttributionRow = {
  inserted: number | string | null;
  skipped: number | string | null;
};

type TriggerResult = {
  resolved: number;
  inserted: number;
  skipped: number;
  refreshed: boolean;
  refresh_error: string | null;
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-service-role-key",
};

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

function getSafeLimit(raw: unknown): number {
  const parsed = Number(raw ?? 1000);

  if (!Number.isFinite(parsed)) {
    return 1000;
  }

  return Math.max(1, Math.min(5000, Math.trunc(parsed)));
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function parseTenantId(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  const tenantId = raw.trim();

  if (!tenantId) {
    return null;
  }

  if (!isValidUuid(tenantId)) {
    throw new Error("tenant_id must be a valid UUID.");
  }

  return tenantId;
}

async function readRequestPayload(request: Request): Promise<Record<string, unknown>> {
  if (request.method !== "POST") {
    return {};
  }

  try {
    const payload = (await request.json()) as Record<string, unknown>;
    return payload && typeof payload === "object" ? payload : {};
  } catch {
    return {};
  }
}

function getAuthorizationToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

async function runPipeline(params: {
  supabaseUrl: string;
  serviceRoleKey: string;
  tenantId: string | null;
  limit: number;
}): Promise<{ data: TriggerResult | null; error: string | null }> {
  const { supabaseUrl, serviceRoleKey, tenantId, limit } = params;

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: resolvedRows, error: resolveError } = await supabase.rpc("resolve_identity_edges", {
    p_tenant_id: tenantId,
    p_limit: limit,
  });

  if (resolveError) {
    return { data: null, error: `resolve_identity_edges failed: ${resolveError.message}` };
  }

  const { data: deterministicRows, error: deterministicError } = await supabase.rpc(
    "deterministic_attribution",
    {
      p_tenant_id: tenantId,
      p_limit: limit,
    }
  );

  if (deterministicError) {
    return {
      data: null,
      error: `deterministic_attribution failed: ${deterministicError.message}`,
    };
  }

  const row = ((deterministicRows ?? []) as DeterministicAttributionRow[])[0] ?? null;
  const inserted = toNumber(row?.inserted);
  const skipped = toNumber(row?.skipped);
  const resolved = Array.isArray(resolvedRows) ? resolvedRows.length : 0;

  let refreshed = false;
  let refreshError: string | null = null;

  if (inserted > 0) {
    const firstRefresh = await supabase.rpc("refresh_ads_analytics_engine");

    if (!firstRefresh.error) {
      refreshed = true;
    } else {
      const secondRefresh = await supabase.rpc("refresh_analytics_views");

      if (!secondRefresh.error) {
        refreshed = true;
      } else {
        refreshError = `${firstRefresh.error.message} | ${secondRefresh.error.message}`;
      }
    }
  }

  return {
    data: {
      resolved,
      inserted,
      skipped,
      refreshed,
      refresh_error: refreshError,
    },
    error: null,
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (request.method !== "GET" && request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl =
    (Deno.env.get("SUPABASE_URL") ?? Deno.env.get("NEXT_PUBLIC_SUPABASE_URL") ?? "").trim();
  const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      {
        error: "Missing SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.",
      },
      500
    );
  }

  const token = (getAuthorizationToken(request) ?? "").trim();
  const serviceRoleHeader = request.headers.get("x-service-role-key")?.trim() ?? "";
  const apiKeyHeader = request.headers.get("apikey")?.trim() ?? "";
  const strictTriggerSecret =
    (Deno.env.get("ATTRIBUTION_FUNCTION_SECRET") ?? "").trim();

  if (strictTriggerSecret) {
    if (token !== strictTriggerSecret) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
  }

  const hasCredential =
    token.length > 0 || serviceRoleHeader.length > 0 || apiKeyHeader.length > 0;

  if (!hasCredential) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const payload = await readRequestPayload(request);

  let tenantId: string | null;

  try {
    tenantId =
      parseTenantId(payload.tenant_id) ??
      parseTenantId(payload.tenantId) ??
      parseTenantId(url.searchParams.get("tenant_id"));
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Invalid tenant_id.",
      },
      400
    );
  }

  const limitFromPayload = payload.limit;
  const limitFromQuery = url.searchParams.get("limit");
  const limit = getSafeLimit(limitFromPayload ?? limitFromQuery ?? 1000);

  const result = await runPipeline({
    supabaseUrl,
    serviceRoleKey,
    tenantId,
    limit,
  });

  if (result.error || !result.data) {
    return jsonResponse({ error: result.error ?? "Pipeline failed." }, 500);
  }

  return jsonResponse({ status: "WORKER_LIVE", ...result.data }, 200);
});


