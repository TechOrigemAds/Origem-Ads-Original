// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// MODO BIGODE: CRON 5MIN
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type TenantRow = {
  id: string;
};

type CapabilityRow = {
  tenant_id: string;
};

type DeterministicAttributionRow = {
  inserted: number | string | null;
  skipped: number | string | null;
};

const BATCH_SIZE = 5;

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) {
    return false;
  }

  const code = (error.code ?? "").toUpperCase();

  if (code === "42703" || code === "42P01" || code === "PGRST204") {
    return true;
  }

  const message = (error.message ?? "").toLowerCase();

  return (
    message.includes("does not exist") ||
    message.includes("column") ||
    message.includes("relation")
  );
}

async function fetchTenantsBatch(supabase: ReturnType<typeof createClient>): Promise<TenantRow[]> {
  const byColumn = await supabase
    .from("tenants")
    .select("id")
    .eq("radarenabled", true)
    .limit(BATCH_SIZE);

  if (!byColumn.error) {
    return (byColumn.data ?? []) as TenantRow[];
  }

  if (!isMissingColumnError(byColumn.error)) {
    throw new Error(`Failed loading tenants by radarenabled: ${byColumn.error.message}`);
  }

  const byCapability = await supabase
    .from("tenant_capabilities")
    .select("tenant_id")
    .eq("capability", "radar")
    .eq("is_enabled", true)
    .limit(BATCH_SIZE);

  if (!byCapability.error && (byCapability.data?.length ?? 0) > 0) {
    const rows = (byCapability.data ?? []) as CapabilityRow[];
    const ids = Array.from(new Set(rows.map((row) => row.tenant_id).filter(Boolean)));
    return ids.map((id) => ({ id }));
  }

  const fallback = await supabase.from("tenants").select("id").limit(BATCH_SIZE);

  if (fallback.error) {
    throw new Error(`Failed loading fallback tenant batch: ${fallback.error.message}`);
  }

  return (fallback.data ?? []) as TenantRow[];
}

async function triggerTenant(params: {
  supabase: ReturnType<typeof createClient>;
  tenantId: string;
  baseUrl: string;
  supabaseUrl: string;
  serviceRoleKey: string;
  attributionFunctionSecret: string;
}): Promise<{ ok: boolean; endpoint: string; status: number; body: string }> {
  const {
    supabase,
    tenantId,
    baseUrl,
    supabaseUrl,
    serviceRoleKey,
    attributionFunctionSecret,
  } = params;
  const endpoints = [
    `${baseUrl}/api/attribution/run`,
    `${baseUrl}/api/attributionrun`,
    `${trimTrailingSlash(supabaseUrl)}/functions/v1/attribution`,
  ];

  const bearerToken = attributionFunctionSecret || serviceRoleKey;
  let lastFailure: { endpoint: string; status: number; body: string } | null = null;

  for (const endpoint of endpoints) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-service-role-key": serviceRoleKey,
        Authorization: `Bearer ${bearerToken}`,
        apikey: serviceRoleKey,
      },
      body: JSON.stringify({ tenantId }),
    });

    const body = await response.text();

    if (response.ok) {
      return {
        ok: true,
        endpoint,
        status: response.status,
        body,
      };
    }

    lastFailure = {
      endpoint,
      status: response.status,
      body,
    };
  }

  // Final fallback: run the pipeline directly via RPC, independent of HTTP route/auth issues.
  const { data: resolvedRows, error: resolveError } = await supabase.rpc("resolve_identity_edges", {
    p_tenant_id: tenantId,
    p_limit: 1000,
  });

  if (resolveError) {
    if (lastFailure) {
      return {
        ok: false,
        endpoint: lastFailure.endpoint,
        status: lastFailure.status,
        body: `${lastFailure.body} | ${resolveError.message}`,
      };
    }

    return {
      ok: false,
      endpoint: "rpc:resolve_identity_edges",
      status: 500,
      body: resolveError.message,
    };
  }

  const { data: deterministicRows, error: deterministicError } = await supabase.rpc(
    "deterministic_attribution",
    {
      p_tenant_id: tenantId,
      p_limit: 1000,
    }
  );

  if (deterministicError) {
    return {
      ok: false,
      endpoint: "rpc:deterministic_attribution",
      status: 500,
      body: deterministicError.message,
    };
  }

  const row = ((deterministicRows ?? []) as DeterministicAttributionRow[])[0] ?? null;
  const inserted = toNumber(row?.inserted);

  if (inserted > 0) {
    const refreshPrimary = await supabase.rpc("refresh_ads_analytics_engine");

    if (refreshPrimary.error) {
      const refreshFallback = await supabase.rpc("refresh_analytics_views");

      if (refreshFallback.error) {
        return {
          ok: false,
          endpoint: "rpc:refresh",
          status: 500,
          body: `${refreshPrimary.error.message} | ${refreshFallback.error.message}`,
        };
      }
    }
  }

  return {
    ok: true,
    endpoint: "rpc:fallback",
    status: 200,
    body: JSON.stringify({
      resolved: Array.isArray(resolvedRows) ? resolvedRows.length : 0,
      inserted,
      skipped: toNumber(row?.skipped),
    }),
  };
}

Deno.serve(async (request) => {
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
  const nextPublicUrl = trimTrailingSlash((Deno.env.get("NEXT_PUBLIC_URL") ?? "").trim());
  const attributionFunctionSecret =
    (Deno.env.get("ATTRIBUTION_FUNCTION_SECRET") ?? "").trim();

  if (!supabaseUrl || !serviceRoleKey || !nextPublicUrl) {
    return new Response("Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or NEXT_PUBLIC_URL", {
      status: 500,
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const startedAt = Date.now();

  try {
    const tenants = await fetchTenantsBatch(supabase);

    const summary = {
      status: "Cron OK",
      batch_size: tenants.length,
      ok: 0,
      failed: 0,
      duration_ms: 0,
      results: [] as Array<{
        tenant_id: string;
        ok: boolean;
        endpoint: string;
        status: number;
      }>,
    };

    for (const tenant of tenants) {
      const tenantId = tenant.id;

      if (!tenantId) {
        continue;
      }

      try {
        const result = await triggerTenant({
          supabase,
          tenantId,
          baseUrl: nextPublicUrl,
          supabaseUrl,
          serviceRoleKey,
          attributionFunctionSecret,
        });

        if (result.ok) {
          summary.ok += 1;
        } else {
          summary.failed += 1;
        }

        summary.results.push({
          tenant_id: tenantId,
          ok: result.ok,
          endpoint: result.endpoint,
          status: result.status,
        });

        console.log("tenant processed", tenantId, {
          ok: result.ok,
          endpoint: result.endpoint,
          status: result.status,
        });
      } catch (tenantError) {
        summary.failed += 1;

        summary.results.push({
          tenant_id: tenantId,
          ok: false,
          endpoint: "/api/attribution/run",
          status: 500,
        });

        console.error("tenant processing failed", tenantId, tenantError);
      }
    }

    summary.duration_ms = Date.now() - startedAt;

    return new Response(JSON.stringify(summary), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("cron-attribution failed", error);

    return new Response(
      JSON.stringify({
        status: "Cron Failed",
        error: error instanceof Error ? error.message : "unknown error",
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  }
});


