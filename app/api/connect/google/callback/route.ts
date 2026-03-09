import { NextRequest, NextResponse } from "next/server";
import {
  GOOGLE_SCOPES,
  buildDashboardAdsUrl,
  buildLoginUrl,
  clearGoogleStateCookie,
  exchangeGoogleCodeForToken,
  fetchGoogleUserInfo,
  getGoogleConfig,
  getGoogleStateCookie,
  resolveUserTenantFromSession,
  tokenExpiryIso,
  upsertGoogleAdAccount,
} from "@/app/api/connect/google/shared";

function redirectWithError(requestUrl: URL, code: string, details?: string, clearState = false) {
  const response = NextResponse.redirect(
    buildDashboardAdsUrl(requestUrl, {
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
      "oauth_denied";

    return redirectWithError(requestUrl, oauthError, details, true);
  }

  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const cookieState = getGoogleStateCookie(request);

  if (!code || !state || !cookieState || state !== cookieState) {
    return redirectWithError(requestUrl, "invalid_state", "State mismatch", true);
  }

  const googleConfigResult = getGoogleConfig();

  if (!googleConfigResult.ok) {
    return redirectWithError(
      requestUrl,
      "google_env_missing",
      googleConfigResult.missing.join(","),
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

    return redirectWithError(requestUrl, sessionResult.reason, sessionResult.error, true);
  }

  const tokenResult = await exchangeGoogleCodeForToken({
    code,
    config: googleConfigResult.config,
  });

  if ("error" in tokenResult) {
    return redirectWithError(requestUrl, "token_exchange_failed", tokenResult.error, true);
  }

  const userInfoResult = await fetchGoogleUserInfo(tokenResult.accessToken);
  const fallbackAccountId = `google-${sessionResult.user.id.slice(0, 8)}`;
  const externalAccountId = userInfoResult.profile?.sub || fallbackAccountId;
  const accountName =
    userInfoResult.profile?.email || userInfoResult.profile?.name || "Google Ads";

  const upsertResult = await upsertGoogleAdAccount({
    tenantId: sessionResult.tenantId,
    userId: sessionResult.user.id,
    accessToken: tokenResult.accessToken,
    refreshToken: tokenResult.refreshToken,
    tokenExpiresAt: tokenExpiryIso(tokenResult.expiresIn),
    externalAccountId,
    accountName,
    metadata: {
      source: "google_oauth",
      oauth_connection_status: "active",
      token_validated_with: "google_token_exchange",
      token_validated_at: new Date().toISOString(),
      requested_scopes: GOOGLE_SCOPES,
      granted_scopes: tokenResult.grantedScopes,
      profile: userInfoResult.profile,
      profile_error: userInfoResult.error,
      connected_at: new Date().toISOString(),
    },
  });

  if (!upsertResult.ok) {
    return redirectWithError(requestUrl, "save_failed", upsertResult.error, true);
  }

  const response = NextResponse.redirect(
    buildDashboardAdsUrl(requestUrl, {
      connected: "google",
      status: "success",
    })
  );

  clearGoogleStateCookie(response);

  return response;
}
