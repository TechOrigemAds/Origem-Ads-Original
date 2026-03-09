import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  buildDashboardAdsUrl,
  buildLoginUrl,
  resolveUserTenantFromSession,
  tokenExpiryIso,
} from "@/app/api/connect/meta/shared";

export const GOOGLE_STATE_COOKIE = "google_oauth_state";
export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/adwords",
  "openid",
  "email",
  "profile",
];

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
  id_token?: string;
  error?: string;
  error_description?: string;
};

type GoogleUserInfoPayload = {
  sub?: string;
  email?: string;
  name?: string;
};

type UpsertRuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

type GoogleConnectionRow = {
  tenant_id: string;
  account_id: string;
  access_token: string;
  account_name: string;
  external_account_id: string;
  status: "active" | "connected";
  token_expires_at: string | null;
  connected_at: string;
  created_by: string;
  metadata: Record<string, unknown>;
  updated_at: string;
  refresh_token?: string;
};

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

function isStatusConstraintError(error: UpsertRuntimeError | null): boolean {
  if (!error) {
    return false;
  }

  if (error.code === "23514") {
    return mentionsColumn(error, "status") || errorText(error).includes("ad_accounts_status_check");
  }

  return false;
}

export function getGoogleConfig(): { ok: true; config: GoogleConfig } | { ok: false; missing: string[] } {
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

export function buildGoogleAuthUrl(config: GoogleConfig, state: string): URL {
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", config.clientId);
  authUrl.searchParams.set("redirect_uri", config.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("include_granted_scopes", "true");
  authUrl.searchParams.set("prompt", "consent");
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

export async function exchangeGoogleCodeForToken(params: {
  code: string;
  config: GoogleConfig;
}): Promise<
  | {
      accessToken: string;
      refreshToken: string | null;
      expiresIn: number | null;
      grantedScopes: string[];
    }
  | { error: string }
> {
  const body = new URLSearchParams();
  body.set("code", params.code);
  body.set("client_id", params.config.clientId);
  body.set("client_secret", params.config.clientSecret);
  body.set("redirect_uri", params.config.redirectUri);
  body.set("grant_type", "authorization_code");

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
      error: error instanceof Error ? error.message : "Google token request failed",
    };
  }

  const payload = (await response.json().catch(() => null)) as GoogleTokenPayload | null;

  if (!response.ok || !payload?.access_token) {
    const details = payload?.error_description || payload?.error;
    return {
      error: details || `Google token exchange failed (${response.status})`,
    };
  }

  const scopes = (payload.scope || "")
    .split(" ")
    .map((scope) => scope.trim())
    .filter(Boolean);

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token || null,
    expiresIn: typeof payload.expires_in === "number" ? payload.expires_in : null,
    grantedScopes: scopes,
  };
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<
  { profile: { sub: string; email: string | null; name: string | null }; error: null } | { profile: null; error: string }
> {
  let response: Response;

  try {
    response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
  } catch (error) {
    return {
      profile: null,
      error: error instanceof Error ? error.message : "Google userinfo request failed",
    };
  }

  const payload = (await response.json().catch(() => null)) as GoogleUserInfoPayload | null;

  if (!response.ok) {
    return {
      profile: null,
      error: `Google userinfo request failed (${response.status})`,
    };
  }

  if (!payload?.sub) {
    return {
      profile: null,
      error: "Google userinfo did not return subject",
    };
  }

  return {
    profile: {
      sub: payload.sub,
      email: payload.email || null,
      name: payload.name || null,
    },
    error: null,
  };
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

  const baseRow = {
    tenant_id: params.tenantId,
    account_id: params.externalAccountId,
    access_token: params.accessToken,
    account_name: params.accountName,
    external_account_id: params.externalAccountId,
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

  const buildGoogleRow = (status: "active" | "connected", includeRefreshToken: boolean): GoogleConnectionRow => {
    const row: GoogleConnectionRow = {
      ...baseRow,
      status,
    };

    if (includeRefreshToken && params.refreshToken) {
      row.refresh_token = params.refreshToken;
    }

    return row;
  };

  const tryWrite = async (statusValue: "active" | "connected") => {
    let row = buildGoogleRow(statusValue, true);

    let upsertError = await runUpsert(
      {
        ...row,
        platform: "google_ads",
        provider: "google",
      },
      "tenant_id,platform"
    );

    if (isMissingColumn(upsertError, "refresh_token")) {
      row = buildGoogleRow(statusValue, false);
      upsertError = await runUpsert(
        {
          ...row,
          platform: "google_ads",
          provider: "google",
        },
        "tenant_id,platform"
      );
    }

    if (isMissingColumn(upsertError, "provider")) {
      upsertError = await runUpsert(
        {
          ...row,
          platform: "google_ads",
        },
        "tenant_id,platform"
      );
    }

    if (isConflictTargetError(upsertError) || isMissingColumn(upsertError, "platform")) {
      upsertError = await runUpsert(
        {
          ...row,
          provider: "google",
        },
        "tenant_id,provider"
      );
    }

    return upsertError;
  };

  let upsertError = await tryWrite("active");

  if (isStatusConstraintError(upsertError)) {
    upsertError = await tryWrite("connected");
  }

  if (upsertError) {
    return {
      ok: false,
      error: upsertError.message || "Failed to persist Google OAuth connection",
    };
  }

  return { ok: true };
}

export {
  buildDashboardAdsUrl,
  buildLoginUrl,
  resolveUserTenantFromSession,
  tokenExpiryIso,
};
