import type { User } from "@supabase/supabase-js";

// Jornada oficial do produto:
// Landing -> Pricing -> Auth -> Onboarding curto -> Tracking Links/New -> Preview -> Paywall -> Dashboard
// Por isso o pós-auth padrão aponta para a primeira ativação, não para o dashboard.
export const DEFAULT_POST_AUTH_REDIRECT = "/dashboard/tracking-links/new";
export const DEFAULT_POST_SIGNUP_REDIRECT = "/dashboard/tracking-links/new";
const OAUTH_NEW_USER_WINDOW_MS = 90 * 1000;

export type AuthIntent = "login" | "signup";
export type AuthMethod = "email" | "google" | "phone";
export type SupportedPlan = "starter" | "pro";
export type SurfacePlan = "análise" | "proteção" | "lucro";

const LEGACY_TO_SURFACE_PLAN: Record<SupportedPlan, SurfacePlan> = {
  starter: "proteção",
  pro: "lucro",
};

const SURFACE_TO_LEGACY_PLAN: Record<SurfacePlan, SupportedPlan | null> = {
  análise: null,
  proteção: "starter",
  lucro: "pro",
};

const SURFACE_PLAN_LABELS: Record<SurfacePlan, string> = {
  análise: "Diagnóstico",
  proteção: "Proteção",
  lucro: "Lucro",
};

const LEGACY_REDIRECT_MAP: Record<string, string> = {
  "/dashboard/tracking-links/new": DEFAULT_POST_AUTH_REDIRECT,
  "/connect-ads": DEFAULT_POST_AUTH_REDIRECT,
};
const DISALLOWED_POST_AUTH_PATHS = new Set([
  "/login",
  "/signup",
  "/recuperar-senha",
]);

function normalizeRedirectPathname(value: string): string {
  const pathname = value.split(/[?#]/, 1)[0] ?? "/";
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function normalizeAuthIntent(
  value: string | null | undefined
): AuthIntent {
  return value === "signup" ? "signup" : "login";
}

export function normalizePlan(
  value: string | null | undefined
): SurfacePlan | null {
  if (!value) return null;

  if (value === "análise" || value === "proteção" || value === "lucro") {
    return value;
  }

  if (value === "starter" || value === "pro") {
    return LEGACY_TO_SURFACE_PLAN[value];
  }

  return null;
}

export function getLegacyPlan(
  value: string | null | undefined
): SupportedPlan | null {
  const surfacePlan = normalizePlan(value);
  if (!surfacePlan) return null;
  return SURFACE_TO_LEGACY_PLAN[surfacePlan];
}

export function getPlanLabel(value: string | null | undefined): string | null {
  const surfacePlan = normalizePlan(value);
  if (!surfacePlan) return null;
  return SURFACE_PLAN_LABELS[surfacePlan];
}

export function getSignupRedirect(plan: string | null | undefined): string {
  const normalizedPlan = normalizePlan(plan);

  if (normalizedPlan) {
    return `${DEFAULT_POST_SIGNUP_REDIRECT}?plan=${encodeURIComponent(
      normalizedPlan
    )}`;
  }

  return DEFAULT_POST_SIGNUP_REDIRECT;
}

export function sanitizeRelativeRedirect(
  value: string | null | undefined
): string | null {
  if (!value) return null;

  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    /[\r\n]/.test(value)
  ) {
    return null;
  }

  let decoded: string;

  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }

  if (
    !decoded.startsWith("/") ||
    decoded.startsWith("//") ||
    decoded.startsWith("/\\") ||
    /[\r\n]/.test(decoded)
  ) {
    return null;
  }

  const decodedPathname = normalizeRedirectPathname(decoded);
  if (DISALLOWED_POST_AUTH_PATHS.has(decodedPathname)) {
    return null;
  }

  return value;
}

function normalizeLegacyRedirect(value: string): string {
  if (value in LEGACY_REDIRECT_MAP) {
    return LEGACY_REDIRECT_MAP[value];
  }

  return value;
}

export function getPostAuthRedirect(value: string | null | undefined): string {
  const safeRedirect = sanitizeRelativeRedirect(value);

  if (!safeRedirect) {
    return DEFAULT_POST_AUTH_REDIRECT;
  }

  return normalizeLegacyRedirect(safeRedirect);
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

export function buildLegalAcceptanceMetadata(
  method: AuthMethod,
  name?: string | null
) {
  return {
    legal_acceptance_method: method,
    legal_acceptance_at: new Date().toISOString(),
    ...(name ? { full_name: name } : {}),
  };
}
