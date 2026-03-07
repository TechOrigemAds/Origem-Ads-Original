import { NextRequest, NextResponse } from "next/server";
import {
  META_SCOPES,
  buildDashboardAdsUrl,
  buildLoginUrl,
  clearMetaStateCookie,
  exchangeCodeForLongLivedToken,
  getMetaConfig,
  getMetaStateCookie,
  listMetaAdAccounts,
  resolveUserTenantFromSession,
  tokenExpiryIso,
  upsertMetaAdAccount,
} from "@/app/api/connect/meta/shared";

function redirectWithError(requestUrl: URL, code: string, details?: string, clearState = false) {
  const response = NextResponse.redirect(
    buildDashboardAdsUrl(requestUrl, {
      error: code,
      details: details || "",
    })
  );

  if (clearState) {
    clearMetaStateCookie(response);
  }

  return response;
}

export async function GET(request: NextRequest) {
  const requestUrl = request.nextUrl;

  const metaError = requestUrl.searchParams.get("error");

  if (metaError) {
    const details =
      requestUrl.searchParams.get("error_description") ||
      requestUrl.searchParams.get("error_reason") ||
      "oauth_denied";

    return redirectWithError(requestUrl, metaError, details, true);
  }

  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const cookieState = getMetaStateCookie(request);

  if (!code || !state || !cookieState || state !== cookieState) {
    return redirectWithError(requestUrl, "invalid_state", "State mismatch", true);
  }

  const metaConfigResult = getMetaConfig();

  if (!metaConfigResult.ok) {
    return redirectWithError(
      requestUrl,
      "meta_env_missing",
      metaConfigResult.missing.join(","),
      true
    );
  }

  const sessionResult = await resolveUserTenantFromSession();

  if (!sessionResult.ok) {
    if (sessionResult.reason === "unauthorized") {
      const response = NextResponse.redirect(buildLoginUrl(requestUrl));
      clearMetaStateCookie(response);
      return response;
    }

    return redirectWithError(requestUrl, sessionResult.reason, sessionResult.error, true);
  }

  const tokenResult = await exchangeCodeForLongLivedToken({
    code,
    config: metaConfigResult.config,
  });

  if ("error" in tokenResult) {
    return redirectWithError(requestUrl, "token_exchange_failed", tokenResult.error, true);
  }

  const accountsResult = await listMetaAdAccounts({
    accessToken: tokenResult.accessToken,
    graphVersion: metaConfigResult.config.graphVersion,
  });

  if (accountsResult.error) {
    return redirectWithError(
      requestUrl,
      "token_validation_failed",
      accountsResult.error,
      true
    );
  }

  const primaryAccount = accountsResult.accounts[0] ?? null;

  const upsertResult = await upsertMetaAdAccount({
    tenantId: sessionResult.tenantId,
    userId: sessionResult.user.id,
    accessToken: tokenResult.accessToken,
    externalAccountId: primaryAccount?.id ?? null,
    accountName: primaryAccount?.name ?? "Meta Ads",
    tokenExpiresAt: tokenExpiryIso(tokenResult.expiresIn),
    metadata: {
      source: "meta_oauth",
      oauth_connection_status: "active",
      token_source: tokenResult.source,
      token_validated_with: "me/adaccounts",
      token_validated_at: new Date().toISOString(),
      scopes: META_SCOPES,
      primary_account: primaryAccount,
      graph_version: metaConfigResult.config.graphVersion,
      fetched_accounts: accountsResult.accounts.length,
      connected_at: new Date().toISOString(),
    },
  });

  if (!upsertResult.ok) {
    return redirectWithError(requestUrl, "save_failed", upsertResult.error, true);
  }

  const response = NextResponse.redirect(
    buildDashboardAdsUrl(requestUrl, {
      connected: "meta",
      status: "success",
    })
  );

  clearMetaStateCookie(response);

  return response;
}
