import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;

export const paywallCopy = {
  hero: {
    eyebrow: "Proteger verba e buscar lucro",
    title: "Você já viu um sinal real.",
    subtitle:
      "Daqui em diante, o produto ajuda a defender o que está vazando e encontrar onde vale investir mais. Sem chute. Sem excesso.",
  },
  note: {
    title: "O que continua daqui",
    body:
      "O primeiro sinal já mostrou que existe uma decisão real para tomar. O próximo passo é seguir com mais base para parar, ajustar ou aumentar.",
  },
  bullets: [
    "ver onde cortar desperdício primeiro",
    "ver o que merece ajuste antes de insistir",
    "ver onde pode existir mais lucro",
  ],
  primaryCtaLabel: "Seguir para proteger verba e buscar lucro",
  secondaryCtaLabel: "Voltar para o primeiro sinal",
  publicCtaReference: dominantPublicCta,
} as const;

const enPaywallCopy = {
  hero: {
    eyebrow: "Protect budget and find profit",
    title: "You already saw a real signal.",
    subtitle:
      "From here, the product helps defend what is leaking and find where it is worth investing more. No guessing. No excess.",
  },
  note: {
    title: "What continues from here",
    body:
      "The first signal already showed there is a real decision to make. The next step is to keep going with more basis to stop, adjust, or scale.",
  },
  bullets: [
    "see where to cut waste first",
    "see what deserves adjustment before pushing harder",
    "see where there may be more profit",
  ],
  primaryCtaLabel: "Keep going to protect budget and find profit",
  secondaryCtaLabel: "Back to the first signal",
  publicCtaReference: "Start guided diagnosis",
} as const;

const esPaywallCopy = {
  hero: {
    eyebrow: "Proteger presupuesto y buscar lucro",
    title: "Ya viste una señal real.",
    subtitle:
      "Desde aquí, el producto ayuda a defender lo que se está escapando y encontrar dónde vale invertir más. Sin adivinar. Sin exceso.",
  },
  note: {
    title: "Lo que sigue desde aquí",
    body:
      "La primera señal ya mostró que existe una decisión real por tomar. El siguiente paso es seguir con más base para parar, ajustar o aumentar.",
  },
  bullets: [
    "ver dónde cortar desperdicio primero",
    "ver qué merece ajuste antes de insistir",
    "ver dónde puede haber más lucro",
  ],
  primaryCtaLabel: "Seguir para proteger presupuesto y buscar lucro",
  secondaryCtaLabel: "Volver a la primera señal",
  publicCtaReference: "Empezar diagnóstico guiado",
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
