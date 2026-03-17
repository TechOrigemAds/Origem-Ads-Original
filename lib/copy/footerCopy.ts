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

const enFooterCopy = {
  copyright: "© 2026 Origem Ads. All rights reserved.",
  links: {
    pricing: "Plans",
    login: "Sign in",
    help: "Help",
  },
} as const;

const esFooterCopy = {
  copyright: "© 2026 Origem Ads. Todos los derechos reservados.",
  links: {
    pricing: "Planes",
    login: "Entrar",
    help: "Ayuda",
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
