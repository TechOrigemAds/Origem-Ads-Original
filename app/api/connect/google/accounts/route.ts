import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { resolveUserTenantFromSession } from "@/app/api/connect/google/shared";

type GoogleAdsAccessibleCustomersResponse = {
  resourceNames?: string[];
};

type GoogleAdsSearchResponse = {
  results?: Array<{
    customer?: {
      id?: string | number;
      descriptiveName?: string;
      currencyCode?: string;
      status?: string;
    };
  }>;
};

type GoogleAdsAccount = {
  id: string;
  customer_id: string;
  name: string;
  descriptive_name: string;
  currency_code: string | null;
  status: string;
};

type GoogleAdAccountConnectionRow = {
  id: string;
  platform?: string | null;
  provider?: string | null;
  status?: string | null;
  access_token: string | null;
  refresh_token?: string | null;
  token_expires_at?: string | null;
  metadata?: {
    oauth_placeholder?: unknown;
  } | null;
  account_id?: string | null;
  external_account_id?: string | null;
  connected_at?: string | null;
  updated_at?: string | null;
};

type DebugStage =
  | "load_connection"
  | "before_refresh"
  | "refresh_token"
  | "list_accessible_customers"
  | "fetch_customer_info"
  | "success";

type GoogleAccountsDebug = {
  enabled: true;
  stage: DebugStage;
  selected_row_id: string | null;
  selected_status: string | null;
  selected_platform: string | null;
  selected_provider: string | null;
  token_present: boolean;
  token_length: number;
  has_refresh_token: boolean;
  refresh_token_length: number;
  token_expires_at: string | null;
  token_expired: boolean;
  developer_token_present: boolean;
  developer_token_length: number;
  google_ads_api_version: string;
  accessible_customer_count?: number;
  customer_ids_count?: number;
  failed_customer_id?: string;
  google_error_status?: number;
  google_error_message?: string;
  tokeninfo_checked?: boolean;
  tokeninfo_ok?: boolean;
  tokeninfo_error_status?: number;
  tokeninfo_error_message?: string;
  tokeninfo_scope_present?: boolean;
  tokeninfo_scopes_count?: number;
  tokeninfo_expires_in_seconds?: number;
  tokeninfo_audience_matches_client?: boolean;
  tokeninfo_email_present?: boolean;
  tokeninfo_issued_to_present?: boolean;
  list_accessible_get_status?: number;
  list_accessible_get_ok?: boolean;
  list_accessible_get_error_message?: string;
  list_accessible_post_status?: number;
  list_accessible_post_ok?: boolean;
  list_accessible_post_error_message?: string;
  list_accessible_post_body_used?: boolean;
  list_accessible_selected_method_recommendation?: "GET" | "POST" | "inconclusive";
  list_accessible_url_host?: string;
  list_accessible_url_path?: string;
  list_accessible_method?: string;
  authorization_header_present?: boolean;
  authorization_header_scheme?: string | null;
  authorization_token_length?: number;
  authorization_token_has_whitespace?: boolean;
  authorization_token_starts_with_ya29?: boolean;
  developer_token_header_present?: boolean;
  developer_token_has_whitespace?: boolean;
  content_type_present?: boolean;
  login_customer_id_header_present?: boolean;
  linked_customer_id_header_present?: boolean;
  request_shape_marker?: string;
  login_customer_env_present?: boolean;
  login_customer_id_normalized_length?: number;
  login_customer_id_has_non_digits?: boolean;
  list_accessible_without_login_status?: number;
  list_accessible_without_login_ok?: boolean;
  list_accessible_without_login_error_message?: string;
  list_accessible_with_login_status?: number;
  list_accessible_with_login_ok?: boolean;
  list_accessible_with_login_error_message?: string;
  list_accessible_login_customer_recommendation?:
    | "with_login_customer_id"
    | "without_login_customer_id"
    | "inconclusive";
  fetch_customer_probe_customer_count?: number;
  fetch_customer_probe_login_env_present?: boolean;
  fetch_customer_probe_login_id_normalized_length?: number;
  fetch_customer_probe_login_id_has_non_digits?: boolean;
  fetch_customer_probe_results?: Array<{
    customer_id_last4: string;
    without_login_status: number;
    without_login_ok: boolean;
    without_login_error_message?: string;
    with_login_status: number;
    with_login_ok: boolean;
    with_login_error_message?: string;
    recommendation:
      | "with_login_customer_id"
      | "without_login_customer_id"
      | "inconclusive";
  }>;
  deploy_marker: string;
};

const GOOGLE_ACCOUNTS_DEPLOY_MARKER =
  "google-accounts-fetch-customer-probe-2026-04-27-a";
const GOOGLE_ADS_API_VERSION = "v20";
const GOOGLE_ADWORDS_SCOPE = "https://www.googleapis.com/auth/adwords";

function getDeveloperToken():
  | { ok: true; value: string }
  | { ok: false; error: string } {
  const value = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim() ?? "";

  if (!value) {
    return {
      ok: false,
      error: "Missing required env GOOGLE_ADS_DEVELOPER_TOKEN",
    };
  }

  return { ok: true, value };
}

function getOAuthClientCredentials():
  | { ok: true; clientId: string; clientSecret: string }
  | { ok: false; error: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";

  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error:
        "Missing required env GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET for token refresh.",
    };
  }

  return { ok: true, clientId, clientSecret };
}

function isGoogleProvider(row: GoogleAdAccountConnectionRow): boolean {
  return row.platform === "google" || row.provider === "google";
}

function isGoogleStatusConnected(row: GoogleAdAccountConnectionRow): boolean {
  return (row.status ?? "").toLowerCase() === "connected";
}

function isPlaceholder(row: GoogleAdAccountConnectionRow): boolean {
  const oauthPlaceholder = row.metadata?.oauth_placeholder;
  const hasPlaceholderFlag = oauthPlaceholder === true;
  const hasPlaceholderToken =
    typeof row.access_token === "string" &&
    row.access_token.trim().toLowerCase() === "oauth_placeholder";

  return hasPlaceholderFlag || hasPlaceholderToken;
}

function isRealGoogleConnection(row: GoogleAdAccountConnectionRow): boolean {
  if (!isGoogleProvider(row)) {
    return false;
  }

  if (!isGoogleStatusConnected(row)) {
    return false;
  }

  if (isPlaceholder(row)) {
    return false;
  }

  return typeof row.access_token === "string" && row.access_token.trim().length > 0;
}

function isTokenExpired(tokenExpiresAt: string | null | undefined): boolean {
  if (!tokenExpiresAt) {
    return false;
  }

  const expiresAtMs = Date.parse(tokenExpiresAt);
  if (!Number.isFinite(expiresAtMs)) {
    return false;
  }

  return expiresAtMs <= Date.now() + 60_000;
}

function createDebugState(enabled: boolean): GoogleAccountsDebug | null {
  if (!enabled) {
    return null;
  }

  return {
    enabled: true,
    stage: "load_connection",
    selected_row_id: null,
    selected_status: null,
    selected_platform: null,
    selected_provider: null,
    token_present: false,
    token_length: 0,
    has_refresh_token: false,
    refresh_token_length: 0,
    token_expires_at: null,
    token_expired: false,
    developer_token_present: false,
    developer_token_length: 0,
    google_ads_api_version: GOOGLE_ADS_API_VERSION,
    deploy_marker: GOOGLE_ACCOUNTS_DEPLOY_MARKER,
  };
}

function setDebugSelectedRow(
  debug: GoogleAccountsDebug | null,
  row: GoogleAdAccountConnectionRow | null,
  accessToken: string,
  refreshToken: string | null,
  tokenExpired: boolean
): void {
  if (!debug) {
    return;
  }

  debug.selected_row_id = row?.id ?? null;
  debug.selected_status = row?.status ?? null;
  debug.selected_platform = row?.platform ?? null;
  debug.selected_provider = row?.provider ?? null;
  debug.token_present = accessToken.length > 0;
  debug.token_length = accessToken.length;
  debug.has_refresh_token = Boolean(refreshToken && refreshToken.length > 0);
  debug.refresh_token_length = refreshToken?.length ?? 0;
  debug.token_expires_at = row?.token_expires_at ?? null;
  debug.token_expired = tokenExpired;
}

function setDebugGoogleError(
  debug: GoogleAccountsDebug | null,
  status: number,
  message: string
): void {
  if (!debug) {
    return;
  }

  debug.google_error_status = status;
  debug.google_error_message = message;
}

async function checkTokenInfo(accessToken: string): Promise<
  | {
      ok: true;
      scopePresent: boolean;
      scopesCount: number;
      expiresInSeconds: number | null;
      audienceMatchesClient: boolean;
      emailPresent: boolean;
      issuedToPresent: boolean;
    }
  | { ok: false; status: number; message: string }
> {
  let response: Response;

  try {
    response = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
  } catch (error) {
    return {
      ok: false,
      status: 502,
      message:
        error instanceof Error ? error.message : "Failed to call OAuth tokeninfo.",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null;

  if (!response.ok || !payload) {
    const message =
      (payload?.error_description as string | undefined) ||
      (payload?.error as string | undefined) ||
      `OAuth tokeninfo failed (${response.status})`;

    return {
      ok: false,
      status: response.status || 500,
      message,
    };
  }

  const scopeRaw = typeof payload.scope === "string" ? payload.scope : "";
  const scopes = scopeRaw
    .split(" ")
    .map((scope) => scope.trim())
    .filter(Boolean);
  const scopePresent = scopes.includes(GOOGLE_ADWORDS_SCOPE);

  const expiresInRaw = payload.expires_in;
  const expiresInSeconds =
    typeof expiresInRaw === "string" && /^\d+$/.test(expiresInRaw)
      ? Number(expiresInRaw)
      : typeof expiresInRaw === "number" && Number.isFinite(expiresInRaw)
        ? expiresInRaw
        : null;

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const aud = typeof payload.aud === "string" ? payload.aud : null;
  const azp = typeof payload.azp === "string" ? payload.azp : null;
  const audienceMatchesClient =
    Boolean(clientId) && (aud === clientId || azp === clientId);

  const emailPresent = typeof payload.email === "string" && payload.email.length > 0;
  const issuedToPresent = Boolean(aud || azp);

  return {
    ok: true,
    scopePresent,
    scopesCount: scopes.length,
    expiresInSeconds,
    audienceMatchesClient,
    emailPresent,
    issuedToPresent,
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  debug: GoogleAccountsDebug | null
) {
  const responseBody = debug ? { ...body, debug } : body;

  const response = NextResponse.json(responseBody, { status });
  response.headers.set(
    "x-origem-google-accounts-version",
    GOOGLE_ACCOUNTS_DEPLOY_MARKER
  );

  return response;
}

async function refreshAccessToken(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<
  | {
      ok: true;
      accessToken: string;
      refreshToken: string | null;
      tokenExpiresAt: string | null;
    }
  | { ok: false; status: number; error: string }
> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: params.refreshToken,
    client_id: params.clientId,
    client_secret: params.clientSecret,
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
      ok: false,
      status: 502,
      error:
        error instanceof Error
          ? error.message
          : "Failed to refresh Google OAuth token.",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        access_token?: string;
        expires_in?: number;
        refresh_token?: string;
        error?: string;
        error_description?: string;
      }
    | null;

  if (!response.ok || !payload?.access_token) {
    return {
      ok: false,
      status: response.status || 401,
      error:
        payload?.error_description ||
        payload?.error ||
        `Google token refresh failed (${response.status})`,
    };
  }

  const expiresIn =
    typeof payload.expires_in === "number" && payload.expires_in > 0
      ? payload.expires_in
      : null;
  const tokenExpiresAt = expiresIn
    ? new Date(Date.now() + expiresIn * 1000).toISOString()
    : null;

  return {
    ok: true,
    accessToken: payload.access_token,
    refreshToken:
      typeof payload.refresh_token === "string" && payload.refresh_token.trim()
        ? payload.refresh_token.trim()
        : null,
    tokenExpiresAt,
  };
}

async function persistRefreshedToken(params: {
  admin: ReturnType<typeof getSupabaseAdminClient>;
  tenantId: string;
  row: GoogleAdAccountConnectionRow;
  accessToken: string;
  refreshToken: string | null;
  tokenExpiresAt: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!params.admin) {
    return { ok: false, error: "Supabase admin client not configured on server." };
  }

  const effectiveRefreshToken =
    params.refreshToken && params.refreshToken.trim().length > 0
      ? params.refreshToken
      : typeof params.row.refresh_token === "string" &&
          params.row.refresh_token.trim().length > 0
        ? params.row.refresh_token
        : null;

  const { error } = await params.admin
    .from("ad_accounts")
    .update({
      access_token: params.accessToken,
      refresh_token: effectiveRefreshToken,
      token_expires_at: params.tokenExpiresAt,
      updated_at: new Date().toISOString(),
      status: "connected",
    })
    .eq("id", params.row.id)
    .eq("tenant_id", params.tenantId);

  if (error) {
    return {
      ok: false,
      error: error.message || "Failed to persist refreshed Google OAuth token.",
    };
  }

  return { ok: true };
}

function resourceNameToCustomerId(resourceName: string): string | null {
  const match = /^customers\/(\d+)$/.exec(resourceName.trim());
  return match?.[1] ?? null;
}

function buildListAccessibleUrl(): URL {
  return new URL(
    `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers:listAccessibleCustomers`
  );
}

function buildListAccessibleRequestShape(params: {
  accessToken: string;
  developerToken: string;
}) {
  const url = buildListAccessibleUrl();
  const hasAuthorization = Boolean(params.accessToken);
  const authScheme = hasAuthorization ? "Bearer" : null;
  const tokenHasWhitespace = /\s/.test(params.accessToken);
  const developerTokenHasWhitespace = /\s/.test(params.developerToken);

  return {
    list_accessible_url_host: url.host,
    list_accessible_url_path: url.pathname,
    list_accessible_method: "GET",
    authorization_header_present: hasAuthorization,
    authorization_header_scheme: authScheme,
    authorization_token_length: params.accessToken.length,
    authorization_token_has_whitespace: tokenHasWhitespace,
    authorization_token_starts_with_ya29: params.accessToken.startsWith("ya29."),
    developer_token_header_present: Boolean(params.developerToken),
    developer_token_length: params.developerToken.length,
    developer_token_has_whitespace: developerTokenHasWhitespace,
    content_type_present: false,
    login_customer_id_header_present: false,
    linked_customer_id_header_present: false,
    request_shape_marker: GOOGLE_ACCOUNTS_DEPLOY_MARKER,
  } as const;
}

function getNormalizedLoginCustomerId(): {
  present: boolean;
  normalized: string;
  hasNonDigits: boolean;
} {
  const raw = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.trim() ?? "";
  const present = raw.length > 0;
  const normalized = raw.replace(/[\s-]/g, "");
  const hasNonDigits = normalized.length > 0 ? /\D/.test(normalized) : false;

  return {
    present,
    normalized,
    hasNonDigits,
  };
}

async function probeListAccessibleCustomersWithLoginHeader(params: {
  accessToken: string;
  developerToken: string;
  loginCustomerId: string | null;
}): Promise<{ ok: boolean; status: number; errorMessage: string | null }> {
  let response: Response;

  try {
    response = await fetch(buildListAccessibleUrl(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "developer-token": params.developerToken,
        ...(params.loginCustomerId
          ? { "login-customer-id": params.loginCustomerId }
          : {}),
      },
      cache: "no-store",
    });
  } catch (error) {
    return {
      ok: false,
      status: 502,
      errorMessage:
        error instanceof Error
          ? error.message
          : "Failed to call Google Ads API.",
    };
  }

  if (response.ok) {
    return { ok: true, status: response.status, errorMessage: null };
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null;

  return {
    ok: false,
    status: response.status,
    errorMessage:
      payload?.error?.message || `Google Ads API error (${response.status})`,
  };
}

async function listAccessibleCustomers(params: {
  accessToken: string;
  developerToken: string;
}): Promise<
  | { ok: true; customerIds: string[] }
  | { ok: false; status: number; error: string }
> {
  let response: Response;

  try {
    response = await fetch(buildListAccessibleUrl(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "developer-token": params.developerToken,
      },
      cache: "no-store",
    });
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error:
        error instanceof Error
          ? error.message
          : "Failed to call Google Ads API.",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | GoogleAdsAccessibleCustomersResponse
    | { error?: { message?: string } }
    | null;

  if (!response.ok) {
    const message =
      (payload as { error?: { message?: string } } | null)?.error?.message ||
      `Google Ads API error (${response.status})`;

    return {
      ok: false,
      status: response.status,
      error: message,
    };
  }

  const resourceNames =
    payload &&
    typeof payload === "object" &&
    "resourceNames" in payload &&
    Array.isArray(payload.resourceNames)
      ? payload.resourceNames
      : [];

  const customerIds = resourceNames
    .map(resourceNameToCustomerId)
    .filter((id): id is string => Boolean(id));

  return { ok: true, customerIds };
}

async function probeListAccessibleCustomersCall(params: {
  accessToken: string;
  developerToken: string;
  method: "GET" | "POST";
  useBody: boolean;
}): Promise<{ ok: boolean; status: number; errorMessage: string | null }> {
  let response: Response;

  try {
    response = await fetch(buildListAccessibleUrl(), {
      method: params.method,
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "developer-token": params.developerToken,
        ...(params.method === "POST" ? { "Content-Type": "application/json" } : {}),
      },
      ...(params.method === "POST" && params.useBody ? { body: "{}" } : {}),
      cache: "no-store",
    });
  } catch (error) {
    return {
      ok: false,
      status: 502,
      errorMessage:
        error instanceof Error
          ? error.message
          : "Failed to call Google Ads API.",
    };
  }

  if (response.ok) {
    return { ok: true, status: response.status, errorMessage: null };
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null;

  return {
    ok: false,
    status: response.status,
    errorMessage:
      payload?.error?.message || `Google Ads API error (${response.status})`,
  };
}

function buildCustomerSearchQuery(): string {
  return `
    SELECT
      customer.id,
      customer.descriptive_name,
      customer.currency_code,
      customer.status
    FROM customer
    LIMIT 1
  `
    .replace(/\s+/g, " ")
    .trim();
}

async function probeFetchCustomerInfoCall(params: {
  accessToken: string;
  developerToken: string;
  customerId: string;
  loginCustomerId: string | null;
}): Promise<{ ok: boolean; status: number; errorMessage: string | null }> {
  const query = buildCustomerSearchQuery();

  let response: Response;

  try {
    response = await fetch(
      `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers/${params.customerId}/googleAds:search`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "developer-token": params.developerToken,
          "Content-Type": "application/json",
          ...(params.loginCustomerId
            ? { "login-customer-id": params.loginCustomerId }
            : {}),
        },
        body: JSON.stringify({ query }),
        cache: "no-store",
      }
    );
  } catch (error) {
    return {
      ok: false,
      status: 502,
      errorMessage:
        error instanceof Error
          ? error.message
          : "Failed to query Google Ads customer.",
    };
  }

  if (response.ok) {
    return { ok: true, status: response.status, errorMessage: null };
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null;

  return {
    ok: false,
    status: response.status,
    errorMessage:
      payload?.error?.message || `Google Ads customer query failed (${response.status})`,
  };
}

async function fetchCustomerInfo(params: {
  accessToken: string;
  developerToken: string;
  customerId: string;
}): Promise<
  | { ok: true; account: GoogleAdsAccount }
  | { ok: false; status: number; error: string }
> {
  const query = buildCustomerSearchQuery();

  let response: Response;

  try {
    response = await fetch(
      `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers/${params.customerId}/googleAds:search`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "developer-token": params.developerToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
        cache: "no-store",
      }
    );
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error:
        error instanceof Error
          ? error.message
          : "Failed to query Google Ads customer.",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | GoogleAdsSearchResponse
    | { error?: { message?: string } }
    | null;

  if (!response.ok) {
    const message =
      (payload as { error?: { message?: string } } | null)?.error?.message ||
      `Google Ads customer query failed (${response.status})`;

    return {
      ok: false,
      status: response.status,
      error: message,
    };
  }

  const customer =
    payload &&
    typeof payload === "object" &&
    "results" in payload &&
    Array.isArray(payload.results)
      ? payload.results[0]?.customer
      : undefined;
  const idValue = customer?.id != null ? String(customer.id) : params.customerId;
  const nameValue =
    typeof customer?.descriptiveName === "string" &&
    customer.descriptiveName.trim().length > 0
      ? customer.descriptiveName
      : `Google Ads ${idValue}`;
  const statusValue =
    (typeof customer?.status === "string" && customer.status.trim()) ||
    "UNKNOWN";

  return {
    ok: true,
    account: {
      id: idValue,
      customer_id: idValue,
      name: nameValue,
      descriptive_name: nameValue,
      currency_code:
        typeof customer?.currencyCode === "string" && customer.currencyCode.trim()
          ? customer.currencyCode
          : null,
      status: statusValue,
    },
  };
}

export async function GET(request: NextRequest) {
  const debugEnabled = request.nextUrl.searchParams.get("debug") === "google-accounts";
  const fetchCustomerProbeEnabled =
    debugEnabled && request.nextUrl.searchParams.get("fetchCustomerProbe") === "1";
  const loginCustomerProbeEnabled =
    debugEnabled && request.nextUrl.searchParams.get("loginCustomerProbe") === "1";
  const methodProbeEnabled =
    debugEnabled && request.nextUrl.searchParams.get("methodProbe") === "1";
  const requestShapeEnabled =
    debugEnabled && request.nextUrl.searchParams.get("requestShape") === "1";
  const persistAllowed = !debugEnabled;
  const debug = createDebugState(debugEnabled);

  const sessionResult = await resolveUserTenantFromSession();

  if (!sessionResult.ok) {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
        error:
          sessionResult.reason === "unauthorized"
            ? "Unauthorized"
            : "Tenant not found for current session.",
      },
      sessionResult.reason === "unauthorized" ? 401 : 403,
      debug
    );
  }

  const admin = getSupabaseAdminClient();

  if (!admin) {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
        error: "Supabase admin client not configured on server.",
      },
      500,
      debug
    );
  }

  const { data: accountRows, error: accountError } = await admin
    .from("ad_accounts")
    .select(
      "id, platform, provider, status, access_token, refresh_token, token_expires_at, metadata, account_id, external_account_id, connected_at, updated_at"
    )
    .eq("tenant_id", sessionResult.tenantId)
    .or("platform.eq.google,provider.eq.google")
    .order("connected_at", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(20);

  if (accountError) {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
        error: accountError.message || "Failed to load Google Ads connection.",
      },
      500,
      debug
    );
  }

  if (!Array.isArray(accountRows) || accountRows.length === 0) {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
      },
      200,
      debug
    );
  }

  const rows = accountRows as GoogleAdAccountConnectionRow[];
  const realConnectionRow = rows.find(isRealGoogleConnection) ?? null;
  const hasPlaceholderOnly = !realConnectionRow && rows.some(isPlaceholder);

  if (!realConnectionRow && hasPlaceholderOnly) {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
        error: "Google OAuth real is not connected yet.",
      },
      200,
      debug
    );
  }

  const accountRow = realConnectionRow;

  if (!accountRow) {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
      },
      200,
      debug
    );
  }

  let accessToken =
    typeof accountRow.access_token === "string" && accountRow.access_token.trim()
      ? accountRow.access_token.trim()
      : "";
  const refreshToken =
    typeof accountRow.refresh_token === "string" && accountRow.refresh_token.trim()
      ? accountRow.refresh_token.trim()
      : null;
  const expired = isTokenExpired(accountRow.token_expires_at);

  if (debug) {
    debug.stage = "load_connection";
    setDebugSelectedRow(debug, accountRow, accessToken, refreshToken, expired);
  }

  if (!accessToken || accessToken.toLowerCase() === "oauth_placeholder") {
    return jsonResponse(
      {
        connected: false,
        accounts: [],
        error:
          "Google connection is missing a valid access token. Reconnect Google Ads.",
      },
      200,
      debug
    );
  }

  if (debug) {
    debug.stage = "before_refresh";
  }

  if (expired) {
    if (!refreshToken) {
      return jsonResponse(
        {
          connected: false,
          accounts: [],
          error:
            "Google OAuth token expired and no refresh token is available. Reconnect Google Ads.",
        },
        200,
        debug
      );
    }

    if (debug) {
      debug.stage = "refresh_token";
    }

    const oauthClient = getOAuthClientCredentials();
    if (!oauthClient.ok) {
      return jsonResponse(
        {
          connected: false,
          accounts: [],
          error: oauthClient.error,
        },
        500,
        debug
      );
    }

    const refreshed = await refreshAccessToken({
      refreshToken,
      clientId: oauthClient.clientId,
      clientSecret: oauthClient.clientSecret,
    });

    if (!refreshed.ok) {
      setDebugGoogleError(debug, refreshed.status, refreshed.error);

      return jsonResponse(
        {
          connected: false,
          accounts: [],
          error:
            refreshed.status === 400 || refreshed.status === 401
              ? "Google OAuth refresh failed. Reconnect Google Ads."
              : refreshed.error,
        },
        refreshed.status === 400 ? 401 : refreshed.status,
        debug
      );
    }

    accessToken = refreshed.accessToken;

    if (persistAllowed) {
      const persisted = await persistRefreshedToken({
        admin,
        tenantId: sessionResult.tenantId,
        row: accountRow,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        tokenExpiresAt: refreshed.tokenExpiresAt,
      });

      if (!persisted.ok) {
        return jsonResponse(
          {
            connected: false,
            accounts: [],
            error: persisted.error,
          },
          500,
          debug
        );
      }
    }

    if (debug) {
      debug.token_present = accessToken.length > 0;
      debug.token_length = accessToken.length;
    }
  }

  const developerToken = getDeveloperToken();
  if (debug) {
    debug.developer_token_present = developerToken.ok;
    debug.developer_token_length = developerToken.ok
      ? developerToken.value.length
      : 0;
  }

  if (!developerToken.ok) {
    return jsonResponse(
      {
        connected: true,
        accounts: [],
        error: developerToken.error,
      },
      500,
      debug
    );
  }

  if (debug) {
    debug.stage = "list_accessible_customers";
    debug.tokeninfo_checked = false;
    debug.tokeninfo_ok = false;
  }

  if (debug) {
    const tokenInfoResult = await checkTokenInfo(accessToken);
    debug.tokeninfo_checked = true;

    if (tokenInfoResult.ok) {
      debug.tokeninfo_ok = true;
      debug.tokeninfo_scope_present = tokenInfoResult.scopePresent;
      debug.tokeninfo_scopes_count = tokenInfoResult.scopesCount;
      debug.tokeninfo_expires_in_seconds =
        tokenInfoResult.expiresInSeconds ?? undefined;
      debug.tokeninfo_audience_matches_client =
        tokenInfoResult.audienceMatchesClient;
      debug.tokeninfo_email_present = tokenInfoResult.emailPresent;
      debug.tokeninfo_issued_to_present = tokenInfoResult.issuedToPresent;
    } else {
      debug.tokeninfo_ok = false;
      debug.tokeninfo_error_status = tokenInfoResult.status;
      debug.tokeninfo_error_message = tokenInfoResult.message;
      debug.tokeninfo_scope_present = false;
      debug.tokeninfo_scopes_count = 0;
      debug.tokeninfo_audience_matches_client = false;
      debug.tokeninfo_email_present = false;
      debug.tokeninfo_issued_to_present = false;
    }
  }

  if (fetchCustomerProbeEnabled) {
    const loginCustomer = getNormalizedLoginCustomerId();
    const loginCustomerIdForHeader =
      loginCustomer.present &&
      loginCustomer.normalized.length > 0 &&
      !loginCustomer.hasNonDigits
        ? loginCustomer.normalized
        : null;

    const accessibleForProbe = await listAccessibleCustomers({
      accessToken,
      developerToken: developerToken.value,
    });

    const customerIds = accessibleForProbe.ok ? accessibleForProbe.customerIds : [];
    const cappedCustomerIds = customerIds.slice(0, 5);

    const results: Array<{
      customer_id_last4: string;
      without_login_status: number;
      without_login_ok: boolean;
      without_login_error_message?: string;
      with_login_status: number;
      with_login_ok: boolean;
      with_login_error_message?: string;
      recommendation: "with_login_customer_id" | "without_login_customer_id" | "inconclusive";
    }> = [];

    for (const customerId of cappedCustomerIds) {
      const withoutLogin = await probeFetchCustomerInfoCall({
        accessToken,
        developerToken: developerToken.value,
        customerId,
        loginCustomerId: null,
      });

      const withLogin = await probeFetchCustomerInfoCall({
        accessToken,
        developerToken: developerToken.value,
        customerId,
        loginCustomerId: loginCustomerIdForHeader,
      });

      const recommendation =
        withLogin.ok && !withoutLogin.ok
          ? "with_login_customer_id"
          : withoutLogin.ok && !withLogin.ok
            ? "without_login_customer_id"
            : "inconclusive";

      const customerIdLast4 =
        customerId.length >= 4 ? customerId.slice(-4) : customerId;

      results.push({
        customer_id_last4: customerIdLast4,
        without_login_status: withoutLogin.status,
        without_login_ok: withoutLogin.ok,
        without_login_error_message: withoutLogin.errorMessage ?? undefined,
        with_login_status: withLogin.status,
        with_login_ok: withLogin.ok,
        with_login_error_message: withLogin.errorMessage ?? undefined,
        recommendation,
      });
    }

    if (debug) {
      debug.fetch_customer_probe_customer_count = customerIds.length;
      debug.fetch_customer_probe_login_env_present = loginCustomer.present;
      debug.fetch_customer_probe_login_id_normalized_length =
        loginCustomer.normalized.length;
      debug.fetch_customer_probe_login_id_has_non_digits =
        loginCustomer.hasNonDigits;
      debug.fetch_customer_probe_results = results;
      debug.stage = "success";
    }

    return jsonResponse(
      {
        connected: true,
        accounts: [],
      },
      200,
      debug
    );
  }

  if (loginCustomerProbeEnabled) {
    const loginCustomer = getNormalizedLoginCustomerId();
    const loginCustomerIdForHeader =
      loginCustomer.present &&
      loginCustomer.normalized.length > 0 &&
      !loginCustomer.hasNonDigits
        ? loginCustomer.normalized
        : null;

    const withoutLoginProbe = await probeListAccessibleCustomersWithLoginHeader({
      accessToken,
      developerToken: developerToken.value,
      loginCustomerId: null,
    });

    const withLoginProbe = await probeListAccessibleCustomersWithLoginHeader({
      accessToken,
      developerToken: developerToken.value,
      loginCustomerId: loginCustomerIdForHeader,
    });

    if (debug) {
      debug.login_customer_env_present = loginCustomer.present;
      debug.login_customer_id_normalized_length = loginCustomer.normalized.length;
      debug.login_customer_id_has_non_digits = loginCustomer.hasNonDigits;
      debug.list_accessible_without_login_status = withoutLoginProbe.status;
      debug.list_accessible_without_login_ok = withoutLoginProbe.ok;
      debug.list_accessible_without_login_error_message =
        withoutLoginProbe.errorMessage ?? undefined;
      debug.list_accessible_with_login_status = withLoginProbe.status;
      debug.list_accessible_with_login_ok = withLoginProbe.ok;
      debug.list_accessible_with_login_error_message =
        withLoginProbe.errorMessage ?? undefined;
      debug.list_accessible_login_customer_recommendation =
        withLoginProbe.ok && !withoutLoginProbe.ok
          ? "with_login_customer_id"
          : withoutLoginProbe.ok && !withLoginProbe.ok
            ? "without_login_customer_id"
            : "inconclusive";
      debug.stage = "success";
    }

    return jsonResponse(
      {
        connected: true,
        accounts: [],
      },
      200,
      debug
    );
  }

  if (requestShapeEnabled) {
    const requestShape = buildListAccessibleRequestShape({
      accessToken,
      developerToken: developerToken.value,
    });

    if (debug) {
      debug.list_accessible_url_host = requestShape.list_accessible_url_host;
      debug.list_accessible_url_path = requestShape.list_accessible_url_path;
      debug.list_accessible_method = requestShape.list_accessible_method;
      debug.authorization_header_present = requestShape.authorization_header_present;
      debug.authorization_header_scheme = requestShape.authorization_header_scheme;
      debug.authorization_token_length = requestShape.authorization_token_length;
      debug.authorization_token_has_whitespace =
        requestShape.authorization_token_has_whitespace;
      debug.authorization_token_starts_with_ya29 =
        requestShape.authorization_token_starts_with_ya29;
      debug.developer_token_header_present =
        requestShape.developer_token_header_present;
      debug.developer_token_length = requestShape.developer_token_length;
      debug.developer_token_has_whitespace =
        requestShape.developer_token_has_whitespace;
      debug.content_type_present = requestShape.content_type_present;
      debug.login_customer_id_header_present =
        requestShape.login_customer_id_header_present;
      debug.linked_customer_id_header_present =
        requestShape.linked_customer_id_header_present;
      debug.request_shape_marker = requestShape.request_shape_marker;
      debug.stage = "success";
    }

    return jsonResponse(
      {
        connected: true,
        accounts: [],
      },
      200,
      debug
    );
  }

  if (methodProbeEnabled) {
    const getProbe = await probeListAccessibleCustomersCall({
      accessToken,
      developerToken: developerToken.value,
      method: "GET",
      useBody: false,
    });

    const postProbe = await probeListAccessibleCustomersCall({
      accessToken,
      developerToken: developerToken.value,
      method: "POST",
      useBody: true,
    });

    if (debug) {
      debug.list_accessible_get_status = getProbe.status;
      debug.list_accessible_get_ok = getProbe.ok;
      debug.list_accessible_get_error_message = getProbe.errorMessage ?? undefined;
      debug.list_accessible_post_status = postProbe.status;
      debug.list_accessible_post_ok = postProbe.ok;
      debug.list_accessible_post_error_message = postProbe.errorMessage ?? undefined;
      debug.list_accessible_post_body_used = true;
      debug.list_accessible_selected_method_recommendation =
        postProbe.ok && !getProbe.ok
          ? "POST"
          : getProbe.ok && !postProbe.ok
            ? "GET"
            : "inconclusive";
      debug.stage = "success";
    }

    return jsonResponse(
      {
        connected: true,
        accounts: [],
      },
      200,
      debug
    );
  }

  let accessibleResult = await listAccessibleCustomers({
    accessToken,
    developerToken: developerToken.value,
  });

  if (
    !accessibleResult.ok &&
    (accessibleResult.status === 401 || accessibleResult.status === 403) &&
    refreshToken
  ) {
    if (debug) {
      debug.stage = "refresh_token";
      setDebugGoogleError(debug, accessibleResult.status, accessibleResult.error);
    }

    const oauthClient = getOAuthClientCredentials();
    if (oauthClient.ok) {
      const refreshed = await refreshAccessToken({
        refreshToken,
        clientId: oauthClient.clientId,
        clientSecret: oauthClient.clientSecret,
      });

      if (refreshed.ok) {
        accessToken = refreshed.accessToken;
        if (persistAllowed) {
          await persistRefreshedToken({
            admin,
            tenantId: sessionResult.tenantId,
            row: accountRow,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
            tokenExpiresAt: refreshed.tokenExpiresAt,
          });
        }

        if (debug) {
          debug.stage = "list_accessible_customers";
          debug.token_present = accessToken.length > 0;
          debug.token_length = accessToken.length;
        }

        accessibleResult = await listAccessibleCustomers({
          accessToken,
          developerToken: developerToken.value,
        });
      }
    }
  }

  if (!accessibleResult.ok) {
    const status =
      accessibleResult.status === 401 || accessibleResult.status === 403
        ? accessibleResult.status
        : 502;

    setDebugGoogleError(debug, status, accessibleResult.error);

    return jsonResponse(
      {
        connected: true,
        accounts: [],
        error: accessibleResult.error,
      },
      status,
      debug
    );
  }

  if (debug) {
    debug.accessible_customer_count = accessibleResult.customerIds.length;
    debug.customer_ids_count = accessibleResult.customerIds.length;
  }

  if (accessibleResult.customerIds.length === 0) {
    if (debug) {
      debug.stage = "success";
    }

    return jsonResponse(
      {
        connected: true,
        accounts: [],
      },
      200,
      debug
    );
  }

  const accounts: GoogleAdsAccount[] = [];

  for (const customerId of accessibleResult.customerIds) {
    if (debug) {
      debug.stage = "fetch_customer_info";
    }

    let customerResult = await fetchCustomerInfo({
      accessToken,
      developerToken: developerToken.value,
      customerId,
    });

    if (
      !customerResult.ok &&
      (customerResult.status === 401 || customerResult.status === 403) &&
      refreshToken
    ) {
      if (debug) {
        debug.stage = "refresh_token";
        debug.failed_customer_id = customerId;
        setDebugGoogleError(debug, customerResult.status, customerResult.error);
      }

      const oauthClient = getOAuthClientCredentials();
      if (oauthClient.ok) {
        const refreshed = await refreshAccessToken({
          refreshToken,
          clientId: oauthClient.clientId,
          clientSecret: oauthClient.clientSecret,
        });

        if (refreshed.ok) {
          accessToken = refreshed.accessToken;
          if (persistAllowed) {
            await persistRefreshedToken({
              admin,
              tenantId: sessionResult.tenantId,
              row: accountRow,
              accessToken: refreshed.accessToken,
              refreshToken: refreshed.refreshToken,
              tokenExpiresAt: refreshed.tokenExpiresAt,
            });
          }

          if (debug) {
            debug.stage = "fetch_customer_info";
            debug.token_present = accessToken.length > 0;
            debug.token_length = accessToken.length;
          }

          customerResult = await fetchCustomerInfo({
            accessToken,
            developerToken: developerToken.value,
            customerId,
          });
        }
      }
    }

    if (!customerResult.ok) {
      const status =
        customerResult.status === 401 || customerResult.status === 403
          ? customerResult.status
          : 502;

      if (debug) {
        debug.failed_customer_id = customerId;
      }
      setDebugGoogleError(debug, status, customerResult.error);

      return jsonResponse(
        {
          connected: true,
          accounts: [],
          error: customerResult.error,
        },
        status,
        debug
      );
    }

    accounts.push(customerResult.account);
  }

  if (debug) {
    debug.stage = "success";
  }

  return jsonResponse(
    {
      connected: true,
      accounts,
    },
    200,
    debug
  );
}
