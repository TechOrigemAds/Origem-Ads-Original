"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  getLocaleLabel,
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  SUPPORTED_LOCALES,
  type SiteLocale,
} from "@/lib/locale";
import { trackPublicSiteEvent } from "@/lib/public-site-tracking";

type LocaleSwitcherProps = {
  currentLocale?: SiteLocale;
};

function persistLocale(nextLocale: SiteLocale) {
  document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.setAttribute("lang", normalizeLocale(nextLocale));
}

export default function LocaleSwitcher({
  currentLocale = "pt-BR",
}: LocaleSwitcherProps) {
  const router = useRouter();
  const [activeLocale, setActiveLocale] = useState<SiteLocale>(() => {
    if (typeof document === "undefined") {
      return currentLocale;
    }

    return normalizeLocale(document.documentElement.lang);
  });

  function handleLocaleChange(nextLocale: SiteLocale) {
    if (nextLocale === activeLocale) {
      return;
    }

    trackPublicSiteEvent("locale_changed", {
      page: typeof window === "undefined" ? "/" : window.location.pathname,
      section: "locale-switcher",
      locale: activeLocale,
      previous_locale: activeLocale,
      next_locale: nextLocale,
      targetPath: typeof window === "undefined" ? "/" : window.location.pathname,
    });

    persistLocale(nextLocale);
    setActiveLocale(nextLocale);
    router.refresh();
  }

  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-[var(--oa-border)] bg-white/80 p-1"
      aria-label="Language selector"
    >
      {SUPPORTED_LOCALES.map((locale) => {
        const active = locale === activeLocale;

        return (
          <button
            key={locale}
            type="button"
            onClick={() => handleLocaleChange(locale)}
            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              active
                ? "bg-[rgba(34,91,216,0.12)] text-[var(--oa-accent-strong)]"
                : "text-[var(--oa-muted)] hover:text-[var(--oa-ink-strong)]"
            }`}
            aria-pressed={active}
          >
            {getLocaleLabel(locale)}
          </button>
        );
      })}
    </div>
  );
}
