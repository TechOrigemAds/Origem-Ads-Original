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

const BATCH_SIZE = 5;

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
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
  tenantId: string;
  baseUrl: string;
  serviceRoleKey: string;
  attributionRunSecret: string;
  attributionRunBasicAuth: string;
}): Promise<{ ok: boolean; endpoint: string; status: number; body: string }> {
  const { tenantId, baseUrl, serviceRoleKey, attributionRunSecret, attributionRunBasicAuth } = params;
  const endpoint = `${baseUrl}/api/attribution/run`;
  const authorizationHeader =
    attributionRunSecret.length > 0
      ? `Bearer ${attributionRunSecret}`
      : attributionRunBasicAuth.length > 0
      ? `Basic ${btoa(attributionRunBasicAuth)}`
      : `Bearer ${serviceRoleKey}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: authorizationHeader,
  };

  if (attributionRunSecret.length === 0) {
    // Temporary legacy compatibility for Phase A. Remove service-role HTTP auth in Fase B.
    headers["x-service-role-key"] = serviceRoleKey;
    headers.apikey = serviceRoleKey;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ tenantId }),
  });
  const body = await response.text();

  return {
    ok: response.ok,
    endpoint,
    status: response.status,
    body,
  };
}

Deno.serve(async (request) => {
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
  const nextPublicUrl = trimTrailingSlash((Deno.env.get("NEXT_PUBLIC_URL") ?? "").trim());
  const attributionRunSecret =
    (Deno.env.get("ATTRIBUTION_RUN_SECRET") ?? "").trim();
  const attributionRunBasicAuth =
    (Deno.env.get("ATTRIBUTION_RUN_BASIC_AUTH") ?? "").trim();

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
          tenantId,
          baseUrl: nextPublicUrl,
          serviceRoleKey,
          attributionRunSecret,
          attributionRunBasicAuth,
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


