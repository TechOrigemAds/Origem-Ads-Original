// fix: production META_REDIRECT_URI - origemads.com.br
import { NextRequest, NextResponse } from "next/server";
import { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const META_STATE_COOKIE = "meta_oauth_state";
export const META_SCOPES = ["ads_read", "ads_management", "business_management"];

export const CONNECT_SUPPORT_ROUTE = "/connect-ads";
export const POST_CONNECT_SUCCESS_ROUTE = "/preview";

const DEFAULT_GRAPH_VERSION = "v22.0";

type MetaConfig = {
  appId: string;
  appSecret: string;
  redirectUri: string;
  graphVersion: string;
};

type MetaApiErrorPayload = {
  message?: string;
  type?: string;
  code?: number;
};

type MetaTokenPayload = {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  error?: MetaApiErrorPayload;
};

type MetaAccountPayload = {
  id?: string;
  name?: string;
  currency?: string;
  account_status?: string | number | null;
};

type MetaAdAccountsPayload = {
  data?: MetaAccountPayload[];
  error?: MetaApiErrorPayload;
};

export type MetaAdAccount = {
  id: string;
  name: string;
  currency: string | null;
  status: string;
};

export type SessionTenantResult =
  | { ok: true; user: User; tenantId: string }
  | {
      ok: false;
      reason: "unauthorized" | "tenant_not_found" | "server_config";
      error?: string;
    };

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

export function getMetaConfig():
  | { ok: true; config: MetaConfig }
  | { ok: false; missing: string[] } {
  const appId = process.env.META_APP_ID?.trim() ?? "";
  const appSecret = process.env.META_APP_SECRET?.trim() ?? "";
  const redirectUri = process.env.META_REDIRECT_URI?.trim() ?? "";
  const graphVersion =
    process.env.META_GRAPH_VERSION?.trim() || DEFAULT_GRAPH_VERSION;

  const missing: string[] = [];

  if (!appId) {
    missing.push("META_APP_ID");
  }

  if (!appSecret) {
    missing.push("META_APP_SECRET");
  }

  if (!redirectUri) {
    missing.push("META_REDIRECT_URI");
  }

  if (missing.length > 0) {
    return { ok: false, missing };
  }

  return {
    ok: true,
    config: {
      appId,
      appSecret,
      redirectUri,
      graphVersion,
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

export function buildMetaAuthUrl(config: MetaConfig, state: string): URL {
  const authUrl = new URL(
    `https://www.facebook.com/${config.graphVersion}/dialog/oauth`
  );
  authUrl.searchParams.set("client_id", config.appId);
  authUrl.searchParams.set("redirect_uri", config.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("scope", META_SCOPES.join(","));
  return authUrl;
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

function isSchemaFallbackError(errorCode: string | null | undefined): boolean {
  return errorCode === "42P01" || errorCode === "42703";
}

async function fetchMetaJson<T>(
  url: URL
): Promise<{ data: T | null; error: string | null }> {
  let response: Response;

  try {
    response = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
    });
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Meta request failed",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: MetaApiErrorPayload })
    | null;

  if (!response.ok) {
    const metaError =
      payload && "error" in payload ? payload.error?.message : null;
    return {
      data: null,
      error: metaError || `Meta API request failed (${response.status})`,
    };
  }

  if (payload && "error" in payload && payload.error?.message) {
    return {
      data: null,
      error: payload.error.message,
    };
  }

  return {
    data: payload as T,
    error: null,
  };
}

export async function exchangeCodeForLongLivedToken(params: {
  code: string;
  config: MetaConfig;
}): Promise<
  | {
      accessToken: string;
      expiresIn: number | null;
      source: "short_lived_fallback" | "long_lived";
    }
  | { error: string }
> {
  const shortTokenUrl = new URL(
    `https://graph.facebook.com/${params.config.graphVersion}/oauth/access_token`
  );
  shortTokenUrl.searchParams.set("client_id", params.config.appId);
  shortTokenUrl.searchParams.set("client_secret", params.config.appSecret);
  shortTokenUrl.searchParams.set("redirect_uri", params.config.redirectUri);
  shortTokenUrl.searchParams.set("code", params.code);

  const shortTokenResult = await fetchMetaJson<MetaTokenPayload>(shortTokenUrl);

  if (shortTokenResult.error || !shortTokenResult.data?.access_token) {
    return {
      error: shortTokenResult.error || "Failed to exchange Meta authorization code",
    };
  }

  const shortToken = shortTokenResult.data.access_token;
  const shortExpiresIn =
    typeof shortTokenResult.data.expires_in === "number"
      ? shortTokenResult.data.expires_in
      : null;

  const longTokenUrl = new URL(
    `https://graph.facebook.com/${params.config.graphVersion}/oauth/access_token`
  );
  longTokenUrl.searchParams.set("grant_type", "fb_exchange_token");
  longTokenUrl.searchParams.set("client_id", params.config.appId);
  longTokenUrl.searchParams.set("client_secret", params.config.appSecret);
  longTokenUrl.searchParams.set("fb_exchange_token", shortToken);

  const longTokenResult = await fetchMetaJson<MetaTokenPayload>(longTokenUrl);

  if (longTokenResult.error || !longTokenResult.data?.access_token) {
    return {
      accessToken: shortToken,
      expiresIn: shortExpiresIn,
      source: "short_lived_fallback",
    };
  }

  const longExpiresIn =
    typeof longTokenResult.data.expires_in === "number"
      ? longTokenResult.data.expires_in
      : shortExpiresIn;

  return {
    accessToken: longTokenResult.data.access_token,
    expiresIn: longExpiresIn,
    source: "long_lived",
  };
}

export async function listMetaAdAccounts(params: {
  accessToken: string;
  graphVersion: string;
}): Promise<{ accounts: MetaAdAccount[]; error: string | null }> {
  const url = new URL(
    `https://graph.facebook.com/${params.graphVersion}/me/adaccounts`
  );
  url.searchParams.set("access_token", params.accessToken);
  url.searchParams.set("fields", "id,name,currency,account_status");
  url.searchParams.set("limit", "200");

  const result = await fetchMetaJson<MetaAdAccountsPayload>(url);

  if (result.error) {
    return {
      accounts: [],
      error: result.error,
    };
  }

  const rows = result.data?.data ?? [];

  const accounts = rows
    .filter((row) => Boolean(row.id))
    .map((row) => ({
      id: String(row.id),
      name: row.name || `Conta ${String(row.id).replace(/^act_/, "")}`,
      currency: row.currency ?? null,
      status: mapMetaAccountStatus(row.account_status),
    }));

  return {
    accounts,
    error: null,
  };
}

export function tokenExpiryIso(expiresInSeconds: number | null): string | null {
  if (!expiresInSeconds || expiresInSeconds <= 0) {
    return null;
  }

  return new Date(Date.now() + expiresInSeconds * 1000).toISOString();
}

export function clearMetaStateCookie(response: NextResponse): void {
  response.cookies.set({
    name: META_STATE_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function getMetaStateCookie(request: NextRequest): string | null {
  return request.cookies.get(META_STATE_COOKIE)?.value ?? null;
}

export function setMetaStateCookie(response: NextResponse, state: string): void {
  response.cookies.set({
    name: META_STATE_COOKIE,
    value: state,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
  });
}

function mapMetaAccountStatus(code: string | number | null | undefined): string {
  const numericCode = Number(code);

  if (!Number.isFinite(numericCode)) {
    return "unknown";
  }

  const statusMap: Record<number, string> = {
    1: "active",
    2: "disabled",
    3: "unsettled",
    7: "pending_risk_review",
    8: "pending_settlement",
    9: "in_grace_period",
    100: "pending_closure",
    101: "closed",
    201: "any_active",
  };

  return statusMap[numericCode] || "unknown";
}

export type UpsertRuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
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
    return (
      mentionsColumn(error, "status") ||
      errorText(error).includes("ad_accounts_status_check")
    );
  }

  return false;
}

export async function upsertMetaAdAccount(params: {
  tenantId: string;
  userId: string;
  accessToken: string;
  externalAccountId: string | null;
  accountName: string;
  tokenExpiresAt: string | null;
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
    status: "active",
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

  const tryWrite = async (statusValue: "active" | "connected") => {
    const rowWithStatus = { ...baseRow, status: statusValue };

    let upsertError = await runUpsert(
      {
        ...rowWithStatus,
        platform: "meta",
        provider: "meta",
      },
      "tenant_id,platform"
    );

    if (isMissingColumn(upsertError, "provider")) {
      upsertError = await runUpsert(
        {
          ...rowWithStatus,
          platform: "meta",
        },
        "tenant_id,platform"
      );
    }

    if (isConflictTargetError(upsertError) || isMissingColumn(upsertError, "platform")) {
      upsertError = await runUpsert(
        {
          ...rowWithStatus,
          provider: "meta",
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

  if (!upsertError) {
    const { data: statusRows } = await admin
      .from("ad_accounts")
      .select("status")
      .eq("tenant_id", params.tenantId)
      .eq("platform", "meta")
      .limit(1);

    const persistedStatus =
      Array.isArray(statusRows) && statusRows.length > 0
        ? String((statusRows[0] as { status?: string | null }).status ?? "")
        : "";

    if (persistedStatus && persistedStatus !== "active") {
      const fallbackError = await tryWrite("connected");

      if (fallbackError) {
        upsertError = fallbackError;
      }
    }
  }

  if (upsertError) {
    return {
      ok: false,
      error: upsertError.message || "Failed to persist Meta OAuth connection",
    };
  }

  return { ok: true };
}
