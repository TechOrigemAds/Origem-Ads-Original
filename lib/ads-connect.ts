import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type AdsProvider = "meta" | "google";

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

function isConflictTargetError(error: RuntimeError | null): boolean {
  return error?.code === "42P10";
}

function buildConnectErrorRedirect(requestUrl: URL, code: string) {
  const connectUrl = new URL("/connect-ads", requestUrl.origin);
  connectUrl.searchParams.set("error", code);
  return NextResponse.redirect(connectUrl);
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
  const platform = provider === "google" ? "google_ads" : provider;
  const accountId = `${platform}-${user.id.slice(0, 8)}`;

  const baseRow = {
    tenant_id: tenantId,
    platform,
    account_id: accountId,
    access_token: "oauth_placeholder",
    account_name: "placeholder",
    provider,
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
    return (error ?? null) as RuntimeError | null;
  };

  // Prefer canonical platform contract, with legacy provider fallback.
  let upsertError = await runUpsert(baseRow, "tenant_id,platform");

  if (isMissingColumn(upsertError, "provider")) {
    const rowWithoutProvider: Record<string, unknown> = { ...baseRow };
    delete rowWithoutProvider.provider;
    upsertError = await runUpsert(rowWithoutProvider, "tenant_id,platform");
  }

  if (isConflictTargetError(upsertError) || isMissingColumn(upsertError, "platform")) {
    const rowWithProviderKey: Record<string, unknown> = { ...baseRow };
    delete rowWithProviderKey.platform;
    upsertError = await runUpsert(rowWithProviderKey, "tenant_id,provider");
  }

  if (upsertError) {
    if (upsertError.code === "42P01") {
      return buildConnectErrorRedirect(requestUrl, "ad_accounts_missing");
    }

    return buildConnectErrorRedirect(requestUrl, "save_failed");
  }

  return NextResponse.redirect(new URL("/analyzing", requestUrl.origin));
}
