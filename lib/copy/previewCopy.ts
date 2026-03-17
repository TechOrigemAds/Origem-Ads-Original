import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";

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
