import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { checkApiRateLimit } from "@/lib/rate-limit";

const FREE_DAILY_LIMIT = 1000;
const RATE_WINDOW_SECONDS_DAY = 60 * 60 * 24;

type PlanTier = "free" | "pro";

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

type UsersApiKeyRow = {
  id: string;
  tenant_id?: string | null;
  plan_tier?: string | null;
};

type ApiKeyAuthContext = {
  supabase: SupabaseClient;
  userId: string;
  tenantId: string;
  planTier: PlanTier;
  apiKey: string;
};

type ApiKeyAuthResult =
  | { ok: true; context: ApiKeyAuthContext }
  | { ok: false; response: NextResponse };

export type ApiPlanRateResult = {
  allowed: boolean;
  planTier: PlanTier;
  dailyLimit: number | null;
  requestCount: number;
  remaining: number | null;
  retryAfterSeconds: number;
};

function normalizePlanTier(value: string | null | undefined): PlanTier {
  return value?.trim().toLowerCase() === "pro" ? "pro" : "free";
}

function isSchemaFallbackError(errorCode: string | null | undefined): boolean {
  return errorCode === "42P01" || errorCode === "42703";
}

function readApiKey(request: NextRequest): string | null {
  const raw = request.headers.get("x-api-key")?.trim() ?? "";
  return raw.length > 0 ? raw : null;
}

async function resolveTenantIdForApiUser(params: {
  supabase: SupabaseClient;
  userId: string;
  userTenantId: string | null;
}): Promise<{ tenantId: string | null; fatalError: string | null }> {
  const { supabase, userId, userTenantId } = params;

  if (userTenantId) {
    return { tenantId: userTenantId, fatalError: null };
  }

  const profileQuery = supabase
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const { data: profileRow, error: profileError } = await profileQuery;

  if (profileError && !isSchemaFallbackError(profileError.code)) {
    return { tenantId: null, fatalError: profileError.message };
  }

  const profileTenantId = (profileRow as TenantCandidate | null)?.tenant_id ?? null;

  if (profileTenantId) {
    return { tenantId: profileTenantId, fatalError: null };
  }

  const memberQuery = supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const { data: memberRow, error: memberError } = await memberQuery;

  if (memberError && !isSchemaFallbackError(memberError.code)) {
    return { tenantId: null, fatalError: memberError.message };
  }

  const memberTenantId = (memberRow as TenantCandidate | null)?.tenant_id ?? null;

  if (memberTenantId) {
    return { tenantId: memberTenantId, fatalError: null };
  }

  const legacyQuery = supabase
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const { data: legacyRow, error: legacyError } = await legacyQuery;

  if (legacyError && !isSchemaFallbackError(legacyError.code)) {
    return { tenantId: null, fatalError: legacyError.message };
  }

  const legacyTenantId = (legacyRow as TenantCandidate | null)?.tenant_id ?? null;

  if (legacyTenantId) {
    return { tenantId: legacyTenantId, fatalError: null };
  }

  const ownerQuery = supabase
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();

  const { data: ownerRow, error: ownerError } = await ownerQuery;

  if (ownerError && !isSchemaFallbackError(ownerError.code)) {
    return { tenantId: null, fatalError: ownerError.message };
  }

  return {
    tenantId: (ownerRow as TenantCandidate | null)?.id ?? null,
    fatalError: null,
  };
}

async function findApiKeyUser(params: {
  supabase: SupabaseClient;
  apiKey: string;
}): Promise<{ row: UsersApiKeyRow | null; fatalError: string | null }> {
  const { supabase, apiKey } = params;

  const selects = ["id,tenant_id,plan_tier", "id,tenant_id", "id,plan_tier", "id"];

  for (const selectColumns of selects) {
    const { data, error } = await supabase
      .from("users")
      .select(selectColumns)
      .eq("api_key", apiKey)
      .limit(1)
      .maybeSingle();

    if (!error) {
      return {
        row: (data as UsersApiKeyRow | null) ?? null,
        fatalError: null,
      };
    }

    if (isSchemaFallbackError(error.code)) {
      continue;
    }

    return {
      row: null,
      fatalError: error.message,
    };
  }

  return {
    row: null,
    fatalError: "api_keys_not_configured",
  };
}

export async function requireApiKeyContext(request: NextRequest): Promise<ApiKeyAuthResult> {
  const apiKey = readApiKey(request);

  if (!apiKey) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Missing X-API-KEY header." }, { status: 401 }),
    };
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Configuracao de ambiente ausente no servidor." },
        { status: 500 }
      ),
    };
  }

  const apiKeyUser = await findApiKeyUser({ supabase, apiKey });

  if (apiKeyUser.fatalError) {
    return {
      ok: false,
      response: NextResponse.json({ error: apiKeyUser.fatalError }, { status: 500 }),
    };
  }

  if (!apiKeyUser.row?.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid API key." }, { status: 401 }),
    };
  }

  const tenantResolution = await resolveTenantIdForApiUser({
    supabase,
    userId: apiKeyUser.row.id,
    userTenantId: apiKeyUser.row.tenant_id ?? null,
  });

  if (tenantResolution.fatalError) {
    return {
      ok: false,
      response: NextResponse.json({ error: tenantResolution.fatalError }, { status: 500 }),
    };
  }

  if (!tenantResolution.tenantId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Tenant not found for API key user." }, { status: 403 }),
    };
  }

  return {
    ok: true,
    context: {
      supabase,
      userId: apiKeyUser.row.id,
      tenantId: tenantResolution.tenantId,
      planTier: normalizePlanTier(apiKeyUser.row.plan_tier),
      apiKey,
    },
  };
}

export async function enforceApiPlanRateLimit(params: {
  supabase: SupabaseClient;
  planTier: PlanTier;
  scope: string;
  identifier: string;
}): Promise<ApiPlanRateResult> {
  const { supabase, planTier, scope, identifier } = params;

  if (planTier === "pro") {
    return {
      allowed: true,
      planTier,
      dailyLimit: null,
      requestCount: 0,
      remaining: null,
      retryAfterSeconds: 0,
    };
  }

  const result = await checkApiRateLimit({
    supabase,
    scope,
    identifier,
    limit: FREE_DAILY_LIMIT,
    windowSeconds: RATE_WINDOW_SECONDS_DAY,
  });

  const remaining = Math.max(0, FREE_DAILY_LIMIT - result.requestCount);

  return {
    allowed: result.allowed,
    planTier,
    dailyLimit: FREE_DAILY_LIMIT,
    requestCount: result.requestCount,
    remaining,
    retryAfterSeconds: result.retryAfterSeconds,
  };
}
