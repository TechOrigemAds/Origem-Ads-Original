import type { SupabaseClient } from "@supabase/supabase-js";

type RateLimitRpcRow = {
  allowed: boolean;
  request_count: number;
  retry_after_seconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  requestCount: number;
  retryAfterSeconds: number;
};

function normalizeIdentifier(identifier: string | null | undefined): string {
  const normalized = identifier?.trim();
  return normalized && normalized.length > 0 ? normalized : "unknown";
}

export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");

  if (forwardedFor) {
    return normalizeIdentifier(forwardedFor.split(",")[0]);
  }

  return normalizeIdentifier(request.headers.get("x-real-ip"));
}

export async function checkApiRateLimit(params: {
  supabase: SupabaseClient;
  scope: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const { supabase, scope, identifier, limit, windowSeconds } = params;

  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_scope: scope,
    p_identifier: normalizeIdentifier(identifier),
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    return {
      allowed: true,
      requestCount: 0,
      retryAfterSeconds: 0,
    };
  }

  const rows = (data ?? []) as RateLimitRpcRow[];
  const row = rows[0];

  if (!row) {
    return {
      allowed: true,
      requestCount: 0,
      retryAfterSeconds: 0,
    };
  }

  return {
    allowed: row.allowed,
    requestCount: row.request_count,
    retryAfterSeconds: row.retry_after_seconds,
  };
}
