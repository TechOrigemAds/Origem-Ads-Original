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
  access_token: string | null;
  metadata?: {
    oauth_placeholder?: unknown;
  } | null;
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
    .select("access_token, metadata, connected_at, updated_at")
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

  const isPlaceholder = (row: GoogleAdAccountConnectionRow): boolean => {
    const oauthPlaceholder = row.metadata?.oauth_placeholder;
    const hasPlaceholderFlag = oauthPlaceholder === true;
    const hasPlaceholderToken =
      typeof row.access_token === "string" &&
      row.access_token.trim().toLowerCase() === "oauth_placeholder";

    return hasPlaceholderFlag || hasPlaceholderToken;
  };

  const realConnectionRow = rows.find((row) => !isPlaceholder(row)) ?? null;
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

  const accessToken =
    typeof accountRow.access_token === "string" && accountRow.access_token.trim()
      ? accountRow.access_token.trim()
      : "";

  if (!accessToken) {
    return NextResponse.json(
      {
        connected: false,
        accounts: [],
        error: "Google connection exists but access_token is missing.",
      },
      { status: 200 }
    );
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

  const accessibleResult = await listAccessibleCustomers({
    accessToken,
    developerToken: developerToken.value,
  });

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
    const customerResult = await fetchCustomerInfo({
      accessToken,
      developerToken: developerToken.value,
      customerId,
    });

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
