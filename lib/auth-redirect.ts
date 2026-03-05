export const DEFAULT_POST_AUTH_REDIRECT = "/connect-ads";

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
