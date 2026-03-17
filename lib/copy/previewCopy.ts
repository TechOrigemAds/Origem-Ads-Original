import { previewCopy as enPreviewCopy } from "@/lib/copy/locales/en";
import { previewCopy as esPreviewCopy } from "@/lib/copy/locales/es";
import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;

export const previewCopy = {
  hero: {
    eyebrow: "Primeiro sinal",
    title: "Algo aqui pede atencao agora.",
    subtitle:
      "Este e o primeiro aha da conta. Pode haver dinheiro escapando. Pode haver uma chance de aumentar. O ponto agora e decidir com mais seguranca.",
  },
  labels: {
    observed: "O que apareceu",
    meaning: "O que isso pode custar",
    nextAction: "O que fazer agora",
    lockedTitle: "Ao continuar, voce tambem ve",
  },
  lockedItems: [
    "onde o dinheiro pode estar escapando",
    "onde vale ajustar antes de insistir",
    "onde pode existir espaco para aumentar",
  ],
  primaryCtaLabel: "Continuar para proteger verba",
  secondaryCtaLabel: "Voltar para conexoes",
  publicCtaReference: dominantPublicCta,
} as const;

export type PreviewCopy = typeof previewCopy;

const previewCopyByLocale: Record<SiteLocale, PreviewCopy> = {
  "pt-BR": previewCopy,
  en: enPreviewCopy,
  es: esPreviewCopy,
};

export function getPreviewCopy(locale: SiteLocale | string | null | undefined): PreviewCopy {
  return previewCopyByLocale[normalizeLocale(locale)];
}
