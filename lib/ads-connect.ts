import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type AdsProvider = "meta" | "google";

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
  const accountId = `${provider}-${user.id.slice(0, 8)}`;

  const { error: upsertError } = await supabase.from("ad_accounts").upsert(
    {
      tenant_id: tenantId,
      platform: provider,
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
    },
    {
      onConflict: "tenant_id,provider",
    }
  );

  if (upsertError) {
    if (upsertError.code === "42P01") {
      return buildConnectErrorRedirect(requestUrl, "ad_accounts_missing");
    }

    return buildConnectErrorRedirect(requestUrl, "save_failed");
  }

  return NextResponse.redirect(new URL("/analyzing", requestUrl.origin));
}
