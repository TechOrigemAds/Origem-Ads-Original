import { NextRequest, NextResponse } from "next/server";
import { SupabaseClient, User } from "@supabase/supabase-js";
import { ensureUserAccountBootstrap } from "@/lib/account-bootstrap";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

type AuthContext = {
  supabase: SupabaseClient;
  user: User;
  tenantId: string;
};

type AuthResult =
  | { ok: true; context: AuthContext }
  | { ok: false; response: NextResponse };

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

function getBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

function isSchemaFallbackError(errorCode: string | null | undefined): boolean {
  return errorCode === "42P01" || errorCode === "42703";
}

async function resolveTenantIdForUser(params: {
  supabase: SupabaseClient;
  user: User;
  requestedTenantId: string | null;
}): Promise<{ tenantId: string | null; fatalError: string | null }> {
  const { supabase, user, requestedTenantId } = params;

  const profileQuery = supabase
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1);

  const { data: profileRow, error: profileError } = requestedTenantId
    ? await profileQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await profileQuery.maybeSingle();

  if (profileError && !isSchemaFallbackError(profileError.code)) {
    return { tenantId: null, fatalError: profileError.message };
  }

  const profileTenantId = (profileRow as TenantCandidate | null)?.tenant_id ?? null;

  if (profileTenantId) {
    return { tenantId: profileTenantId, fatalError: null };
  }

  const ownerQuery = supabase
    .from("tenants")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1);

  const { data: ownerTenant, error: ownerError } = requestedTenantId
    ? await ownerQuery.eq("id", requestedTenantId).maybeSingle()
    : await ownerQuery.maybeSingle();

  if (ownerError && !isSchemaFallbackError(ownerError.code)) {
    return { tenantId: null, fatalError: ownerError.message };
  }

  const ownerTenantId = (ownerTenant as TenantCandidate | null)?.id ?? null;

  if (ownerTenantId) {
    return { tenantId: ownerTenantId, fatalError: null };
  }

  const memberQuery = supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1);

  const { data: memberRow, error: memberError } = requestedTenantId
    ? await memberQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await memberQuery.maybeSingle();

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
    .eq("user_id", user.id)
    .limit(1);

  const { data: legacyRow, error: legacyError } = requestedTenantId
    ? await legacyQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await legacyQuery.maybeSingle();

  if (legacyError && !isSchemaFallbackError(legacyError.code)) {
    return { tenantId: null, fatalError: legacyError.message };
  }

  return {
    tenantId: (legacyRow as TenantCandidate | null)?.tenant_id ?? null,
    fatalError: null,
  };
}

export async function requireTenantContext(request: NextRequest): Promise<AuthResult> {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Configuração de ambiente ausente no servidor." },
        { status: 500 }
      ),
    };
  }

  const token = getBearerToken(request);

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser(token);

  if (userError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  try {
    await ensureUserAccountBootstrap(user);
  } catch (bootstrapError) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            bootstrapError instanceof Error
              ? bootstrapError.message
              : "Failed to bootstrap authenticated account.",
        },
        { status: 500 }
      ),
    };
  }

  const requestedTenantId =
    request.headers.get("x-tenant-id")?.trim() ||
    request.nextUrl.searchParams.get("tenant_id")?.trim() ||
    null;

  const tenantResolution = await resolveTenantIdForUser({
    supabase,
    user,
    requestedTenantId,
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
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return {
    ok: true,
    context: {
      supabase,
      user,
      tenantId: tenantResolution.tenantId,
    },
  };
}
