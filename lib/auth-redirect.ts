export const DEFAULT_POST_AUTH_REDIRECT = "/dashboard";
export const DEFAULT_POST_SIGNUP_REDIRECT = "/onboarding";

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
