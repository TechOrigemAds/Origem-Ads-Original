import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  getMetaConfig,
  listMetaAdAccounts,
  resolveUserTenantFromSession,
} from "@/app/api/connect/meta/shared";

type StoredMetaAccountRow = {
  id: string;
  account_id: string | null;
  external_account_id: string | null;
  account_name: string | null;
  access_token: string | null;
  token_expires_at: string | null;
  status: string | null;
};

type FallbackAccount = {
  id: string;
  name: string;
  currency: null;
  status: string;
};

type RuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

function errorText(error: RuntimeError | null): string {
  return `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
}

function mentionsColumn(error: RuntimeError | null, column: string): boolean {
  return errorText(error).includes(column.toLowerCase());
}

function isMissingColumn(error: RuntimeError | null, column: string): boolean {
  return error?.code === "42703" && mentionsColumn(error, column);
}

function buildFallbackAccount(row: StoredMetaAccountRow): FallbackAccount | null {
  const id = row.external_account_id || row.account_id || row.id;

  if (!id) {
    return null;
  }

  return {
    id,
    name: row.account_name || "Meta Ads",
    currency: null,
    status: row.status || "connected",
  };
}

export async function GET() {
  const metaConfigResult = getMetaConfig();

  if (!metaConfigResult.ok) {
    return NextResponse.json(
      {
        accounts: [],
        error: "Meta OAuth env is missing",
        missing: metaConfigResult.missing,
      },
      { status: 500 }
    );
  }

  const sessionResult = await resolveUserTenantFromSession();

  if (!sessionResult.ok) {
    if (sessionResult.reason === "unauthorized") {
      return NextResponse.json({ accounts: [], error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({ accounts: [], error: "Tenant not found" }, { status: 403 });
  }

  console.log("Resolved tenant:", sessionResult.tenantId);

  const admin = getSupabaseAdminClient();

  if (!admin) {
    return NextResponse.json(
      {
        accounts: [],
        error: "Supabase admin client not configured",
      },
      { status: 500 }
    );
  }

  const selectColumns =
    "id, account_id, external_account_id, account_name, access_token, token_expires_at, status";

  let { data: rows, error: readError } = await admin
    .from("ad_accounts")
    .select(selectColumns)
    .eq("tenant_id", sessionResult.tenantId)
    .eq("platform", "meta")
    .order("updated_at", { ascending: false })
    .limit(1);

  // Legacy fallback for environments that still use provider instead of platform.
  if (isMissingColumn((readError ?? null) as RuntimeError | null, "platform")) {
    const fallbackResult = await admin
      .from("ad_accounts")
      .select(selectColumns)
      .eq("tenant_id", sessionResult.tenantId)
      .eq("provider", "meta")
      .order("updated_at", { ascending: false })
      .limit(1);

    rows = fallbackResult.data;
    readError = fallbackResult.error;
  }

  if (readError) {
    return NextResponse.json(
      {
        accounts: [],
        error: readError.message,
      },
      { status: 500 }
    );
  }

  const accountRow = ((rows ?? [])[0] ?? null) as StoredMetaAccountRow | null;

  if (!accountRow?.access_token) {
    return NextResponse.json({ accounts: [], connected: false });
  }

  const metaAccountsResult = await listMetaAdAccounts({
    accessToken: accountRow.access_token,
    graphVersion: metaConfigResult.config.graphVersion,
  });

  if (metaAccountsResult.error) {
    const fallbackAccount = accountRow ? buildFallbackAccount(accountRow) : null;

    if (fallbackAccount) {
      return NextResponse.json({
        accounts: [fallbackAccount],
        connected: true,
        error: metaAccountsResult.error,
        token_expires_at: accountRow.token_expires_at,
        connection_status: accountRow.status,
      });
    }

    return NextResponse.json(
      {
        accounts: [],
        connected: true,
        error: metaAccountsResult.error,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    accounts: metaAccountsResult.accounts,
    connected: true,
    token_expires_at: accountRow.token_expires_at,
    connection_status: accountRow.status,
  });
}
