import { NextResponse, type NextRequest } from "next/server";
import { ensureUserAccountBootstrap } from "@/lib/account-bootstrap";
import { createClient } from "@/lib/supabase/server";
import {
  buildLegalAcceptanceMetadata,
  getPostAuthRedirect,
  hasAcceptedLegal,
  normalizePlan,
  resolveOAuthRedirect,
} from "@/lib/auth-redirect";

function buildErrorRedirect(origin: string, pathname: "/login" | "/signup", error: string, plan?: string | null) {
  const target = new URL(pathname, origin);
  target.searchParams.set("error", error);

  if (plan) {
    target.searchParams.set("plan", plan);
  }

  return NextResponse.redirect(target);
}

function buildNoticeRedirect(origin: string, pathname: "/login" | "/signup", notice: string, plan?: string | null) {
  const target = new URL(pathname, origin);
  target.searchParams.set("notice", notice);

  if (plan) {
    target.searchParams.set("plan", plan);
  }

  return NextResponse.redirect(target);
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const origin = requestUrl.origin;
  const code = requestUrl.searchParams.get("code");
  const nextTarget = getPostAuthRedirect(requestUrl.searchParams.get("next"));
  const plan = normalizePlan(requestUrl.searchParams.get("plan"));
  const legalAccepted = hasAcceptedLegal(requestUrl.searchParams.get("legal"));

  if (!code) {
    return buildErrorRedirect(origin, "/login", "missing_oauth_code");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return buildErrorRedirect(origin, "/login", "oauth_exchange_failed");
  }

  const oauthUser = data.user ?? null;

  if (oauthUser) {
    try {
      await ensureUserAccountBootstrap(oauthUser);
    } catch {
      await supabase.auth.signOut();
      return buildErrorRedirect(origin, "/login", "oauth_account_bootstrap_failed", plan);
    }
  }

  const redirectTarget = resolveOAuthRedirect({
    user: oauthUser,
    next: nextTarget,
    plan,
  });

  if (redirectTarget.startsWith("/setup")) {
    if (!legalAccepted) {
      await supabase.auth.signOut();
      return buildNoticeRedirect(origin, "/signup", "continue_google_signup", plan);
    }

    await supabase.auth.updateUser({
      data: buildLegalAcceptanceMetadata("google"),
    });
  }

  return NextResponse.redirect(`${origin}${redirectTarget}`);
}
