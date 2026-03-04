import { NextRequest, NextResponse } from "next/server";
import { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

type AuthContext = {
  supabase: SupabaseClient;
  user: User;
  tenantId: string;
};

type AuthResult =
  | { ok: true; context: AuthContext }
  | { ok: false; response: NextResponse };

function getBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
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

  const requestedTenantId =
    request.headers.get("x-tenant-id")?.trim() ||
    request.nextUrl.searchParams.get("tenant_id")?.trim() ||
    null;

  const membershipQuery = supabase
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1);

  const { data: membership, error: membershipError } = requestedTenantId
    ? await membershipQuery.eq("tenant_id", requestedTenantId).maybeSingle()
    : await membershipQuery.maybeSingle();

  if (membershipError || !membership?.tenant_id) {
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
      tenantId: membership.tenant_id,
    },
  };
}
