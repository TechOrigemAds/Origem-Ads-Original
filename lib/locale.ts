import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";

export const LOCALE_COOKIE_NAME = "oa_locale";
export const SUPPORTED_LOCALES = ["pt-BR", "en", "es"] as const;

export type SiteLocale = (typeof SUPPORTED_LOCALES)[number];

export function normalizeLocale(input: string | null | undefined): SiteLocale {
  const value = input?.trim().toLowerCase();

  if (!value) {
    return "pt-BR";
  }

  if (value === "pt" || value === "pt-br") {
    return "pt-BR";
  }

  if (value === "en" || value === "en-us") {
    return "en";
  }

  if (value === "es" || value === "es-es") {
    return "es";
  }

  return "pt-BR";
}

export function resolveLocaleFromCookies(
  cookieStore: Pick<ReadonlyRequestCookies, "get">
): SiteLocale {
  return normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
}

export function getLocaleLabel(locale: SiteLocale) {
  if (locale === "pt-BR") {
    return "PT";
  }

  if (locale === "en") {
    return "EN";
  }

  return "ES";
}
