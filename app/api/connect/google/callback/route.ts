import { NextRequest, NextResponse } from "next/server";
import {
  buildConnectAdsUrl,
  buildLoginUrl,
  clearGoogleStateCookie,
  exchangeCodeForGoogleTokens,
  getGoogleConfig,
  getGoogleStateCookie,
  resolveUserTenantFromSession,
  tokenExpiryIso,
  upsertGoogleAdAccount,
} from "@/app/api/connect/google/shared";

function redirectWithError(
  requestUrl: URL,
  code: string,
  details?: string,
  clearState = false
) {
  const response = NextResponse.redirect(
    buildConnectAdsUrl(requestUrl, {
      error: code,
      details: details || "",
    })
  );

  if (clearState) {
    clearGoogleStateCookie(response);
  }

  return response;
}

export async function GET(request: NextRequest) {
  const requestUrl = request.nextUrl;

  const oauthError = requestUrl.searchParams.get("error");
  if (oauthError) {
    const details =
      requestUrl.searchParams.get("error_description") ||
      requestUrl.searchParams.get("error_subtype") ||
      "google_oauth_failed";

    return redirectWithError(requestUrl, "google_oauth_failed", details, true);
  }

  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const cookieState = getGoogleStateCookie(request);

  if (!code || !state || !cookieState || state !== cookieState) {
    return redirectWithError(
      requestUrl,
      "google_oauth_failed",
      "invalid_state",
      true
    );
  }

  const googleConfigResult = getGoogleConfig();

  if (!googleConfigResult.ok) {
    return redirectWithError(
      requestUrl,
      "google_oauth_failed",
      `missing_env:${googleConfigResult.missing.join(",")}`,
      true
    );
  }

  const sessionResult = await resolveUserTenantFromSession();

  if (!sessionResult.ok) {
    if (sessionResult.reason === "unauthorized") {
      const response = NextResponse.redirect(buildLoginUrl(requestUrl));
      clearGoogleStateCookie(response);
      return response;
    }

    return redirectWithError(
      requestUrl,
      "google_oauth_failed",
      sessionResult.reason,
      true
    );
  }

  const tokenResult = await exchangeCodeForGoogleTokens({
    code,
    config: googleConfigResult.config,
  });

  if ("error" in tokenResult) {
    return redirectWithError(
      requestUrl,
      "google_oauth_failed",
      tokenResult.error,
      true
    );
  }

  const safeExternalAccountId = `google-oauth-${sessionResult.tenantId}`;
  const connectedAt = new Date().toISOString();

  const upsertResult = await upsertGoogleAdAccount({
    tenantId: sessionResult.tenantId,
    userId: sessionResult.user.id,
    accessToken: tokenResult.accessToken,
    refreshToken: tokenResult.refreshToken,
    tokenExpiresAt: tokenExpiryIso(tokenResult.expiresIn),
    externalAccountId: safeExternalAccountId,
    accountName: "Google Ads",
    metadata: {
      source: "google_oauth",
      oauth_placeholder: false,
      scopes: tokenResult.scopes,
      token_type: tokenResult.tokenType,
      connected_at: connectedAt,
      external_account_id_source: "oauth_without_customer_id",
    },
  });

  if (!upsertResult.ok) {
    return redirectWithError(
      requestUrl,
      "google_oauth_failed",
      upsertResult.error,
      true
    );
  }

  const response = NextResponse.redirect(
    buildConnectAdsUrl(requestUrl, {
      connected: "google",
      status: "success",
    })
  );

  clearGoogleStateCookie(response);

  return response;
}
