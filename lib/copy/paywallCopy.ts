import { paywallCopy as enPaywallCopy } from "@/lib/copy/locales/en";
import { paywallCopy as esPaywallCopy } from "@/lib/copy/locales/es";
import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;

export const paywallCopy = {
  hero: {
    eyebrow: "Proteger verba e buscar lucro",
    title: "Voce ja viu um sinal real.",
    subtitle:
      "Daqui em diante, o produto ajuda a defender o que esta vazando e encontrar onde vale investir mais. Sem chute. Sem excesso.",
  },
  note: {
    title: "O que continua daqui",
    body:
      "O primeiro sinal ja mostrou que existe uma decisao real para tomar. O proximo passo e seguir com mais base para parar, ajustar ou aumentar.",
  },
  bullets: [
    "ver onde cortar desperdicio primeiro",
    "ver o que merece ajuste antes de insistir",
    "ver onde pode existir mais lucro",
  ],
  primaryCtaLabel: "Seguir para proteger verba e buscar lucro",
  secondaryCtaLabel: "Voltar para o primeiro sinal",
  publicCtaReference: dominantPublicCta,
} as const;

export type PaywallCopy = typeof paywallCopy;

const paywallCopyByLocale: Record<SiteLocale, PaywallCopy> = {
  "pt-BR": paywallCopy,
  en: enPaywallCopy,
  es: esPaywallCopy,
};

export function getPaywallCopy(locale: SiteLocale | string | null | undefined): PaywallCopy {
  return paywallCopyByLocale[normalizeLocale(locale)];
}
