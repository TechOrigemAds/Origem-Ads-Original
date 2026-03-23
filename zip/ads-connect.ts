import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type AdsProvider = "meta" | "google";

type UpsertRuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

function buildConnectErrorRedirect(requestUrl: URL, code: string) {
  const connectUrl = new URL("/connect-ads", requestUrl.origin);
  connectUrl.searchParams.set("error", code);
  return NextResponse.redirect(connectUrl);
}

function errorText(error: UpsertRuntimeError | null) {
  return `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
}

function mentionsColumn(error: UpsertRuntimeError | null, column: string) {
  return errorText(error).includes(column.toLowerCase());
}

function isConflictTargetError(error: UpsertRuntimeError | null) {
  return error?.code === "42P10";
}

function isMissingColumn(error: UpsertRuntimeError | null, column: string) {
  return error?.code === "42703" && mentionsColumn(error, column);
}

export async function handleAdsConnect(request: Request, provider: AdsProvider) {
  const requestUrl = new URL(request.url);
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    const loginUrl = new URL("/login", requestUrl.origin);
    loginUrl.searchParams.set("next", "/connect-ads");
    return NextResponse.redirect(loginUrl);
  }

  const { data: tenantId, error: tenantError } = await supabase.rpc("get_user_tenant");

  if (tenantError || !tenantId) {
    return buildConnectErrorRedirect(requestUrl, "tenant_not_found");
  }

  const nowIso = new Date().toISOString();
  const accountId = `${provider}-${user.id.slice(0, 8)}`;
  const baseRow = {
    tenant_id: tenantId,
    account_id: accountId,
    access_token: "oauth_placeholder",
    account_name: "placeholder",
    external_account_id: accountId,
    status: "connected",
    connected_at: nowIso,
    created_by: user.id,
    metadata: {
      source: "onboarding",
      oauth_placeholder: true,
    },
    updated_at: nowIso,
  };

  const runUpsert = async (row: Record<string, unknown>, onConflict: string) => {
    const { error } = await supabase.from("ad_accounts").upsert(row, { onConflict });
    return error as UpsertRuntimeError | null;
  };

  // Canonical contract: platform is the unique source of truth in ad_accounts.
  let upsertError = await runUpsert(
    {
      ...baseRow,
      platform: provider,
      provider,
    },
    "tenant_id,platform"
  );

  // Compatibility: some environments may no longer expose provider column.
  if (isMissingColumn(upsertError, "provider")) {
    upsertError = await runUpsert(
      {
        ...baseRow,
        platform: provider,
      },
      "tenant_id,platform"
    );
  }

  // Legacy fallback: environments still using tenant_id+provider unique index.
  if (isConflictTargetError(upsertError) || isMissingColumn(upsertError, "platform")) {
    upsertError = await runUpsert(
      {
        ...baseRow,
        provider,
      },
      "tenant_id,provider"
    );
  }

  if (upsertError) {
    if (upsertError.code === "42P01") {
      return buildConnectErrorRedirect(requestUrl, "ad_accounts_missing");
    }

    return buildConnectErrorRedirect(requestUrl, "save_failed");
  }

  return NextResponse.redirect(new URL("/analyzing", requestUrl.origin));
}
