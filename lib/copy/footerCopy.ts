import { footerCopy as enFooterCopy } from "@/lib/copy/locales/en";
import { footerCopy as esFooterCopy } from "@/lib/copy/locales/es";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

export const footerCopy = {
  copyright: "© 2026 Origem Ads. Todos os direitos reservados.",
  links: {
    pricing: "Planos",
    login: "Entrar",
    help: "Ajuda",
  },
} as const;

export type FooterCopy = typeof footerCopy;

const footerCopyByLocale: Record<SiteLocale, FooterCopy> = {
  "pt-BR": footerCopy,
  en: enFooterCopy,
  es: esFooterCopy,
};

export function getFooterCopy(locale: SiteLocale | string | null | undefined): FooterCopy {
  return footerCopyByLocale[normalizeLocale(locale)];
}
