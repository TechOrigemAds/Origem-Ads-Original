import { NextRequest, NextResponse } from "next/server";
import { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const GOOGLE_STATE_COOKIE = "google_oauth_state";
export const GOOGLE_SCOPES = ["https://www.googleapis.com/auth/adwords"];

export const CONNECT_SUPPORT_ROUTE = "/connect-ads";

type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

type GoogleTokenPayload = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
};

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

export type SessionTenantResult =
  | { ok: true; user: User; tenantId: string }
  | {
      ok: false;
      reason: "unauthorized" | "tenant_not_found";
      error?: string;
    };

export type UpsertRuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

function isSchemaFallbackError(errorCode: string | null | undefined): boolean {
  return errorCode === "42P01" || errorCode === "42703";
}

function errorText(error: UpsertRuntimeError | null): string {
  return `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
}

function mentionsColumn(error: UpsertRuntimeError | null, column: string): boolean {
  return errorText(error).includes(column.toLowerCase());
}

function isConflictTargetError(error: UpsertRuntimeError | null): boolean {
  return error?.code === "42P10";
}

function isMissingColumn(error: UpsertRuntimeError | null, column: string): boolean {
  return error?.code === "42703" && mentionsColumn(error, column);
}

export function getGoogleConfig():
  | { ok: true; config: GoogleConfig }
  | { ok: false; missing: string[] } {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() ?? "";

  const missing: string[] = [];

  if (!clientId) {
    missing.push("GOOGLE_CLIENT_ID");
  }

  if (!clientSecret) {
    missing.push("GOOGLE_CLIENT_SECRET");
  }

  if (!redirectUri) {
    missing.push("GOOGLE_REDIRECT_URI");
  }

  if (missing.length > 0) {
    return { ok: false, missing };
  }

  return {
    ok: true,
    config: {
      clientId,
      clientSecret,
      redirectUri,
    },
  };
}

export function buildConnectAdsUrl(
  requestUrl: URL,
  params?: Record<string, string>
): URL {
  const url = new URL(CONNECT_SUPPORT_ROUTE, requestUrl.origin);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value) {
        url.searchParams.set(key, value);
      }
    }
  }

  return url;
}

export function buildLoginUrl(requestUrl: URL): URL {
  const loginUrl = new URL("/login", requestUrl.origin);
  loginUrl.searchParams.set("next", CONNECT_SUPPORT_ROUTE);
  return loginUrl;
}

export function buildGoogleAuthUrl(config: GoogleConfig, state: string): URL {
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", config.clientId);
  authUrl.searchParams.set("redirect_uri", config.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("include_granted_scopes", "true");
  return authUrl;
}

export function setGoogleStateCookie(response: NextResponse, state: string): void {
  response.cookies.set({
    name: GOOGLE_STATE_COOKIE,
    value: state,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
}

export function getGoogleStateCookie(request: NextRequest): string | null {
  return request.cookies.get(GOOGLE_STATE_COOKIE)?.value ?? null;
}

export function clearGoogleStateCookie(response: NextResponse): void {
  response.cookies.set({
    name: GOOGLE_STATE_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function resolveUserTenantFromSession(): Promise<SessionTenantResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false, reason: "unauthorized", error: userError?.message };
  }

  let lastError: string | undefined;

  const { data: profileRow, error: profileError } = await supabase
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (profileError && !isSchemaFallbackError(profileError.code)) {
    lastError = profileError.message;
  }

  const profileTenantId =
    (profileRow as TenantCandidate | null)?.tenant_id ?? null;

  if (profileTenantId) {
    return {
      ok: true,
      user,
      tenantId: String(profileTenantId),
    };
  }

  const { data: tenantId, error: tenantError } =
    await supabase.rpc("get_user_tenant");

  if (!tenantError && tenantId) {
    return {
      ok: true,
      user,
      tenantId: String(tenantId),
    };
  }

  if (tenantError && !isSchemaFallbackError(tenantError.code)) {
    lastError = tenantError.message;
  }

  const { data: memberRow, error: memberError } = await supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memberError && !isSchemaFallbackError(memberError.code)) {
    lastError = memberError.message;
  }

  const memberTenantId =
    (memberRow as TenantCandidate | null)?.tenant_id ?? null;

  if (memberTenantId) {
    return {
      ok: true,
      user,
      tenantId: String(memberTenantId),
    };
  }

  const { data: ownedTenantRow, error: ownerError } = await supabase
    .from("tenants")
    .select("id")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (ownerError && !isSchemaFallbackError(ownerError.code)) {
    lastError = ownerError.message;
  }

  const ownedTenantId = (ownedTenantRow as TenantCandidate | null)?.id ?? null;

  if (ownedTenantId) {
    return {
      ok: true,
      user,
      tenantId: String(ownedTenantId),
    };
  }

  const { data: legacyRow, error: legacyError } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (legacyError && !isSchemaFallbackError(legacyError.code)) {
    lastError = legacyError.message;
  }

  const legacyTenantId =
    (legacyRow as TenantCandidate | null)?.tenant_id ?? null;

  if (legacyTenantId) {
    return {
      ok: true,
      user,
      tenantId: String(legacyTenantId),
    };
  }

  return {
    ok: false,
    reason: "tenant_not_found",
    error: lastError,
  };
}

export async function exchangeCodeForGoogleTokens(params: {
  code: string;
  config: GoogleConfig;
}): Promise<
  | {
      accessToken: string;
      refreshToken: string | null;
      expiresIn: number | null;
      scopes: string[];
      tokenType: string | null;
    }
  | { error: string }
> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.config.clientId,
    client_secret: params.config.clientSecret,
    redirect_uri: params.config.redirectUri,
    grant_type: "authorization_code",
  });

  let response: Response;

  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
    });
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Google token exchange failed",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | GoogleTokenPayload
    | null;

  if (!response.ok || !payload?.access_token) {
    return {
      error:
        payload?.error_description ||
        payload?.error ||
        `Google token exchange failed (${response.status})`,
    };
  }

  const scopes =
    typeof payload.scope === "string" && payload.scope.trim().length > 0
      ? payload.scope
          .split(" ")
          .map((scope) => scope.trim())
          .filter(Boolean)
      : GOOGLE_SCOPES;

  return {
    accessToken: payload.access_token,
    refreshToken:
      typeof payload.refresh_token === "string" && payload.refresh_token.trim()
        ? payload.refresh_token
        : null,
    expiresIn:
      typeof payload.expires_in === "number" ? payload.expires_in : null,
    scopes,
    tokenType:
      typeof payload.token_type === "string" && payload.token_type.trim()
        ? payload.token_type
        : null,
  };
}

export function tokenExpiryIso(expiresInSeconds: number | null): string | null {
  if (!expiresInSeconds || expiresInSeconds <= 0) {
    return null;
  }

  return new Date(Date.now() + expiresInSeconds * 1000).toISOString();
}

export async function upsertGoogleAdAccount(params: {
  tenantId: string;
  userId: string;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: string | null;
  externalAccountId: string;
  accountName: string;
  metadata: Record<string, unknown>;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return {
      ok: false,
      error: "Supabase admin client not configured on server",
    };
  }

  const nowIso = new Date().toISOString();
  let effectiveRefreshToken = params.refreshToken;

  if (!effectiveRefreshToken) {
    const { data: existingByPlatform } = await admin
      .from("ad_accounts")
      .select("refresh_token")
      .eq("tenant_id", params.tenantId)
      .eq("platform", "google")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const existingPlatformToken =
      existingByPlatform &&
      typeof existingByPlatform.refresh_token === "string" &&
      existingByPlatform.refresh_token.trim()
        ? existingByPlatform.refresh_token
        : null;

    if (existingPlatformToken) {
      effectiveRefreshToken = existingPlatformToken;
    } else {
      const { data: existingByProvider } = await admin
        .from("ad_accounts")
        .select("refresh_token")
        .eq("tenant_id", params.tenantId)
        .eq("provider", "google")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const existingProviderToken =
        existingByProvider &&
        typeof existingByProvider.refresh_token === "string" &&
        existingByProvider.refresh_token.trim()
          ? existingByProvider.refresh_token
          : null;

      if (existingProviderToken) {
        effectiveRefreshToken = existingProviderToken;
      }
    }
  }

  const baseRow = {
    tenant_id: params.tenantId,
    account_id: params.externalAccountId,
    access_token: params.accessToken,
    refresh_token: effectiveRefreshToken,
    account_name: params.accountName,
    external_account_id: params.externalAccountId,
    status: "connected",
    token_expires_at: params.tokenExpiresAt,
    connected_at: nowIso,
    created_by: params.userId,
    metadata: params.metadata,
    updated_at: nowIso,
  };

  const runUpsert = async (row: Record<string, unknown>, onConflict: string) => {
    const { error } = await admin.from("ad_accounts").upsert(row, { onConflict });
    return (error ?? null) as UpsertRuntimeError | null;
  };

  let upsertError = await runUpsert(
    {
      ...baseRow,
      platform: "google",
      provider: "google",
    },
    "tenant_id,platform"
  );

  if (isMissingColumn(upsertError, "provider")) {
    upsertError = await runUpsert(
      {
        ...baseRow,
        platform: "google",
      },
      "tenant_id,platform"
    );
  }

  if (isMissingColumn(upsertError, "account_id")) {
    upsertError = await runUpsert(
      {
        tenant_id: params.tenantId,
        access_token: params.accessToken,
        refresh_token: effectiveRefreshToken,
        account_name: params.accountName,
        external_account_id: params.externalAccountId,
        status: "connected",
        token_expires_at: params.tokenExpiresAt,
        connected_at: nowIso,
        created_by: params.userId,
        metadata: params.metadata,
        updated_at: nowIso,
        platform: "google",
        provider: "google",
      },
      "tenant_id,platform"
    );
  }

  if (isConflictTargetError(upsertError) || isMissingColumn(upsertError, "platform")) {
    upsertError = await runUpsert(
      {
        ...baseRow,
        provider: "google",
      },
      "tenant_id,provider"
    );
  }

  if (upsertError) {
    return {
      ok: false,
      error: upsertError.message || "Failed to persist Google OAuth connection",
    };
  }

  return { ok: true };
}
