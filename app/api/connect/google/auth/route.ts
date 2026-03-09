import { NextRequest, NextResponse } from "next/server";
import {
  buildDashboardAdsUrl,
  buildGoogleAuthUrl,
  buildLoginUrl,
  getGoogleConfig,
  resolveUserTenantFromSession,
  setGoogleStateCookie,
} from "@/app/api/connect/google/shared";

export async function GET(request: NextRequest) {
  const requestUrl = request.nextUrl;
  const googleConfigResult = getGoogleConfig();

  if (!googleConfigResult.ok) {
    return NextResponse.redirect(
      buildDashboardAdsUrl(requestUrl, {
        error: "google_env_missing",
        missing: googleConfigResult.missing.join(","),
      })
    );
  }

  const sessionResult = await resolveUserTenantFromSession();

  if (!sessionResult.ok) {
    if (sessionResult.reason === "unauthorized") {
      return NextResponse.redirect(buildLoginUrl(requestUrl));
    }

    return NextResponse.redirect(
      buildDashboardAdsUrl(requestUrl, {
        error: sessionResult.reason,
      })
    );
  }

  const state = crypto.randomUUID();
  const authUrl = buildGoogleAuthUrl(googleConfigResult.config, state);
  const response = NextResponse.redirect(authUrl);

  setGoogleStateCookie(response, state);

  return response;
}
