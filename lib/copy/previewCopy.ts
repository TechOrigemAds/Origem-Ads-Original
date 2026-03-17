import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;

export const previewCopy = {
  hero: {
    eyebrow: "Primeiro sinal",
    title: "Algo aqui pede atenção agora.",
    subtitle:
      "Este é o primeiro aha da conta. Pode haver dinheiro escapando. Pode haver espaço para aumentar. O ponto agora é decidir com mais segurança.",
  },
  labels: {
    observed: "O que apareceu",
    meaning: "O que isso pode custar",
    nextAction: "O que fazer agora",
    lockedTitle: "Ao continuar, você também vê",
  },
  lockedItems: [
    "onde o dinheiro pode estar escapando",
    "onde vale ajustar antes de insistir",
    "onde pode existir espaço para aumentar",
  ],
  primaryCtaLabel: "Continuar para proteger verba",
  secondaryCtaLabel: "Voltar para conexões",
  publicCtaReference: dominantPublicCta,
} as const;

const enPreviewCopy = {
  hero: {
    eyebrow: "First signal",
    title: "Something here needs attention now.",
    subtitle:
      "This is the first aha from the account. Money may be leaking. There may be room to scale. The point now is to decide with more confidence.",
  },
  labels: {
    observed: "What showed up",
    meaning: "What this may cost",
    nextAction: "What to do now",
    lockedTitle: "When you continue, you also see",
  },
  lockedItems: [
    "where money may be slipping away",
    "where it is worth adjusting before pushing harder",
    "where there may be room to scale",
  ],
  primaryCtaLabel: "Continue to protect budget",
  secondaryCtaLabel: "Back to connections",
  publicCtaReference: "Start guided diagnosis",
} as const;

const esPreviewCopy = {
  hero: {
    eyebrow: "Primera señal",
    title: "Algo aquí pide atención ahora.",
    subtitle:
      "Este es el primer aha de la cuenta. Puede haber dinero escapando. Puede haber espacio para aumentar. El punto ahora es decidir con más seguridad.",
  },
  labels: {
    observed: "Lo que apareció",
    meaning: "Lo que esto puede costar",
    nextAction: "Qué hacer ahora",
    lockedTitle: "Al continuar, también ves",
  },
  lockedItems: [
    "dónde el dinero puede estar escapando",
    "dónde conviene ajustar antes de insistir",
    "dónde puede haber espacio para aumentar",
  ],
  primaryCtaLabel: "Continuar para proteger presupuesto",
  secondaryCtaLabel: "Volver a conexiones",
  publicCtaReference: "Empezar diagnóstico guiado",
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
