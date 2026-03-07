import { NextRequest, NextResponse } from "next/server";
import {
  buildDashboardAdsUrl,
  buildLoginUrl,
  buildMetaAuthUrl,
  getMetaConfig,
  resolveUserTenantFromSession,
  setMetaStateCookie,
} from "@/app/api/connect/meta/shared";

export async function GET(request: NextRequest) {
  const requestUrl = request.nextUrl;
  const metaConfigResult = getMetaConfig();

  if (!metaConfigResult.ok) {
    return NextResponse.redirect(
      buildDashboardAdsUrl(requestUrl, {
        error: "meta_env_missing",
        missing: metaConfigResult.missing.join(","),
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
  const authUrl = buildMetaAuthUrl(metaConfigResult.config, state);
  const response = NextResponse.redirect(authUrl);

  setMetaStateCookie(response, state);

  return response;
}
