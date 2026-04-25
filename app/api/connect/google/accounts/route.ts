import { NextResponse } from "next/server";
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

async function listAccessibleCustomers(params: {
  accessToken: string;
  developerToken: string;
}): Promise<
  | { ok: true; customerIds: string[] }
  | { ok: false; status: number; error: string }
> {
  let response: Response;

  try {
    response = await fetch(
      "https://googleads.googleapis.com/v20/customers:listAccessibleCustomers",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "developer-token": params.developerToken,
        },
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

async function fetchCustomerInfo(params: {
  accessToken: string;
  developerToken: string;
  customerId: string;
}): Promise<
  | { ok: true; account: GoogleAdsAccount }
  | { ok: false; status: number; error: string }
> {
  const query = `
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

  let response: Response;

  try {
    response = await fetch(
      `https://googleads.googleapis.com/v20/customers/${params.customerId}/googleAds:search`,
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
    (typeof customer?.descriptiveName === "string" &&
    customer.descriptiveName.trim().length > 0
      ? customer.descriptiveName
      : `Google Ads ${idValue}`);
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

export async function GET() {
  const sessionResult = await resolveUserTenantFromSession();

  if (!sessionResult.ok) {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
        error:
          sessionResult.reason === "unauthorized"
            ? "Unauthorized"
            : "Tenant not found for current session.",
      },
      { status: sessionResult.reason === "unauthorized" ? 401 : 403 }
    );
  }

  const admin = getSupabaseAdminClient();

  if (!admin) {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
        error: "Supabase admin client not configured on server.",
      },
      { status: 500 }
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
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
        error: accountError.message || "Failed to load Google Ads connection.",
      },
      { status: 500 }
    );
  }

  if (!Array.isArray(accountRows) || accountRows.length === 0) {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
      },
      { status: 200 }
    );
  }

  const rows = accountRows as GoogleAdAccountConnectionRow[];
  const realConnectionRow = rows.find(isRealGoogleConnection) ?? null;
  const hasPlaceholderOnly = !realConnectionRow && rows.some(isPlaceholder);

  if (!realConnectionRow && hasPlaceholderOnly) {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
        error: "Google OAuth real is not connected yet.",
      },
      { status: 200 }
    );
  }

  const accountRow = realConnectionRow;

  if (!accountRow) {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
      },
      { status: 200 }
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

  if (!accessToken || accessToken.toLowerCase() === "oauth_placeholder") {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
        error:
          "Google connection is missing a valid access token. Reconnect Google Ads.",
      },
      { status: 200 }
    );
  }

  const expired = isTokenExpired(accountRow.token_expires_at);
  if (expired) {
    if (!refreshToken) {
      return NextResponse.json(
        {
          connected: false,
          accounts: [],
          error:
            "Google OAuth token expired and no refresh token is available. Reconnect Google Ads.",
        },
        { status: 200 }
      );
    }

    const oauthClient = getOAuthClientCredentials();
    if (!oauthClient.ok) {
      return NextResponse.json(
        {
          connected: false,
          accounts: [],
          error: oauthClient.error,
        },
        { status: 500 }
      );
    }

    const refreshed = await refreshAccessToken({
      refreshToken,
      clientId: oauthClient.clientId,
      clientSecret: oauthClient.clientSecret,
    });

    if (!refreshed.ok) {
      return NextResponse.json(
        {
          connected: false,
          accounts: [],
          error:
            refreshed.status === 400 || refreshed.status === 401
              ? "Google OAuth refresh failed. Reconnect Google Ads."
              : refreshed.error,
        },
        { status: refreshed.status === 400 ? 401 : refreshed.status }
      );
    }

    accessToken = refreshed.accessToken;

    const persisted = await persistRefreshedToken({
      admin,
      tenantId: sessionResult.tenantId,
      row: accountRow,
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      tokenExpiresAt: refreshed.tokenExpiresAt,
    });

    if (!persisted.ok) {
      return NextResponse.json(
        {
          connected: false,
          accounts: [],
          error: persisted.error,
        },
        { status: 500 }
      );
    }
  }

  const developerToken = getDeveloperToken();
  if (!developerToken.ok) {
    return NextResponse.json(
      {
        connected: true,
        accounts: [],
        error: developerToken.error,
      },
      { status: 500 }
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
    const oauthClient = getOAuthClientCredentials();
    if (oauthClient.ok) {
      const refreshed = await refreshAccessToken({
        refreshToken,
        clientId: oauthClient.clientId,
        clientSecret: oauthClient.clientSecret,
      });

      if (refreshed.ok) {
        accessToken = refreshed.accessToken;
        await persistRefreshedToken({
          admin,
          tenantId: sessionResult.tenantId,
          row: accountRow,
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
          tokenExpiresAt: refreshed.tokenExpiresAt,
        });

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

    return NextResponse.json(
      {
        connected: true,
        accounts: [],
        error: accessibleResult.error,
      },
      { status }
    );
  }

  if (accessibleResult.customerIds.length === 0) {
    return NextResponse.json(
      {
        connected: true,
        accounts: [],
      },
      { status: 200 }
    );
  }

  const accounts: GoogleAdsAccount[] = [];

  for (const customerId of accessibleResult.customerIds) {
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
      const oauthClient = getOAuthClientCredentials();
      if (oauthClient.ok) {
        const refreshed = await refreshAccessToken({
          refreshToken,
          clientId: oauthClient.clientId,
          clientSecret: oauthClient.clientSecret,
        });

        if (refreshed.ok) {
          accessToken = refreshed.accessToken;
          await persistRefreshedToken({
            admin,
            tenantId: sessionResult.tenantId,
            row: accountRow,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
            tokenExpiresAt: refreshed.tokenExpiresAt,
          });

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

      return NextResponse.json(
        {
          connected: true,
          accounts: [],
          error: customerResult.error,
        },
        { status }
      );
    }

    accounts.push(customerResult.account);
  }

  return NextResponse.json(
    {
      connected: true,
      accounts,
    },
    { status: 200 }
  );
}
