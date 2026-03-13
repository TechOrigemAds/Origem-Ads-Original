import type { User } from "@supabase/supabase-js";

export const DEFAULT_POST_AUTH_REDIRECT = "/dashboard";
export const DEFAULT_POST_SIGNUP_REDIRECT = "/onboarding";
const OAUTH_NEW_USER_WINDOW_MS = 90 * 1000;

export type AuthIntent = "login" | "signup";
export type AuthMethod = "email" | "google" | "phone";
export type SupportedPlan = "starter" | "pro";

export function normalizeAuthIntent(value: string | null | undefined): AuthIntent {
  return value === "signup" ? "signup" : "login";
}

export function normalizePlan(value: string | null | undefined): SupportedPlan | null {
  return value === "starter" || value === "pro" ? value : null;
}

export function getSignupRedirect(plan: string | null | undefined): string {
  if (plan === "starter" || plan === "pro") {
    return `${DEFAULT_POST_SIGNUP_REDIRECT}?plan=${plan}`;
  }

  return DEFAULT_POST_SIGNUP_REDIRECT;
}

export function sanitizeRelativeRedirect(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\") || /[\r\n]/.test(value)) {
    return null;
  }

  let decoded: string;

  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }

  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.startsWith("/\\") || /[\r\n]/.test(decoded)) {
    return null;
  }

  return value;
}

export function getPostAuthRedirect(value: string | null | undefined): string {
  return sanitizeRelativeRedirect(value) ?? DEFAULT_POST_AUTH_REDIRECT;
}

export function hasAcceptedLegal(value: string | null | undefined): boolean {
  return value === "accepted";
}

export function buildOAuthCallbackUrl(params: {
  origin: string;
  intent: AuthIntent;
  next?: string | null;
  plan?: string | null;
  legalAccepted?: boolean;
}): string {
  const callbackUrl = new URL("/auth/callback", params.origin);
  callbackUrl.searchParams.set("intent", params.intent);

  const safeNext = sanitizeRelativeRedirect(params.next);
  if (safeNext) {
    callbackUrl.searchParams.set("next", safeNext);
  }

  const plan = normalizePlan(params.plan);
  if (plan) {
    callbackUrl.searchParams.set("plan", plan);
  }

  if (params.legalAccepted) {
    callbackUrl.searchParams.set("legal", "accepted");
  }

  return callbackUrl.toString();
}

export function isLikelyNewAuthUser(
  user: Pick<User, "created_at" | "last_sign_in_at"> | null | undefined
): boolean {
  if (!user?.created_at || !user.last_sign_in_at) {
    return false;
  }

  const createdAt = Date.parse(user.created_at);
  const lastSignInAt = Date.parse(user.last_sign_in_at);

  if (!Number.isFinite(createdAt) || !Number.isFinite(lastSignInAt)) {
    return false;
  }

  return Math.abs(lastSignInAt - createdAt) <= OAUTH_NEW_USER_WINDOW_MS;
}

export function resolveOAuthRedirect(params: {
  user: Pick<User, "created_at" | "last_sign_in_at"> | null | undefined;
  next?: string | null;
  plan?: string | null;
}): string {
  if (isLikelyNewAuthUser(params.user)) {
    return getSignupRedirect(params.plan);
  }

  return getPostAuthRedirect(params.next);
}

export function buildLegalAcceptanceMetadata(method: AuthMethod) {
  return {
    legal_acceptance_method: method,
    legal_acceptance_at: new Date().toISOString(),
  };
}
