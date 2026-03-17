import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";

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
