import { detectCommercialBucket, type CommercialBucket, type CommercialPlan } from "@/lib/billingConfig";
import { sharedCopy } from "@/lib/copy/sharedCopy";
import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";

export type PricingRegion = CommercialBucket;
export type PricingPlanId = CommercialPlan;

export type PricingPlanView = {
  id: PricingPlanId;
  name: string;
  role: string;
  description: string;
  gain: string;
  price: string;
  period: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  href: string;
  ctaLabel: string;
  className: string;
};

export type PricingEntryView = {
  eyebrow: string;
  title: string;
  subtitle: string;
  price: string;
  chips: string[];
  desktopChip?: string;
  supportTitle: string;
  supportSubtitle: string;
  planId: PricingPlanId;
  landingCtaLabel: string;
  fullCtaLabel: string;
};

export type PricingScaleView = {
  eyebrow: string;
  title: string;
  description: string;
  gain: string;
  priceLabel: string;
  badge: string;
  ctaLabel: string;
  href: string;
};

export type PricingPresentation = {
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    valueStatement: string;
  };
  landing: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cardTitle: string;
    cardSubtitle: string;
    bullets: string[];
    ctaLabel: string;
  };
  entry: PricingEntryView;
  plans: PricingPlanView[];
  scale: PricingScaleView;
  shortcuts: {
    eyebrow: string;
    title: string;
    subtitle: string;
    signupCtaLabel: string;
    dashboardCtaLabel: string;
    helpCtaLabel: string;
  };
  region: PricingRegion;
};

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;
const allowedSecondaryCta =
  siteCommercialConstitution.ctaRules.allowedSecondaryCtas[0];

const publishedOffers = Object.fromEntries(
  siteCommercialConstitution.publishedTruth.offers.map((offer) => [offer.id, offer])
) as Record<
  "diagnostico" | "protecao" | "lucro" | "scale",
  (typeof siteCommercialConstitution.publishedTruth.offers)[number]
>;

const planDefinitions: Array<{
  id: PricingPlanId;
  name: string;
  role: string;
  description: string;
  gain: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  ctaLabel: string;
  href: string;
  className: string;
}> = [
  {
    id: "diagnostico",
    name: publishedOffers.diagnostico.label,
    role: "Entrada",
    description: "Abre o primeiro passo com direcao.",
    gain: "Mostra por onde comecar antes de mexer em verba.",
    badge: "Entrada",
    features: [
      "Primeiro sinal do que pede decisao",
      "Entrada simples para a conta",
      "Convite para agir com menos chute",
    ],
    ctaLabel: dominantPublicCta,
    href: "/signup?plan=diagnostico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: publishedOffers.protecao.label,
    role: "Protege a verba",
    description: "Corta desperdicio antes que ele cresca.",
    gain: "Mostra onde parar ou ajustar com mais seguranca.",
    badge: "Base recorrente",
    features: [
      "Sinais de desperdicio mais cedo",
      "Parar, ajustar ou aumentar sem ruido",
      "Acompanhamento do essencial",
    ],
    ctaLabel: dominantPublicCta,
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: publishedOffers.lucro.label,
    role: "Plano principal",
    description: "Decide melhor onde aumentar, ajustar ou parar.",
    gain: "Mostra onde o dinheiro funciona e onde ele escapa.",
    badge: "Plano principal",
    featured: true,
    features: [
      "Tudo do plano Protecao",
      "Mais espaco para aumentar com seguranca",
      "Mais base para investir melhor",
    ],
    ctaLabel: dominantPublicCta,
    href: "/signup?plan=lucro",
    className: "border-white/10 bg-white/[0.03]",
  },
];

export function getPricingPresentation(params?: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): PricingPresentation {
  const region = detectCommercialBucket({
    countryCode: params?.countryCode,
    acceptLanguage: params?.acceptLanguage,
  });

  return {
    hero: {
      eyebrow: sharedCopy.navigation.plans,
      title: "Decida melhor. Proteja verba. Busque lucro.",
      subtitle:
        "O diagnostico guiado mostra o primeiro passo. Protecao segura o dinheiro que escapa. Lucro ajuda a investir melhor quando chegar a hora de crescer.",
      valueStatement: "Dinheiro bem visto muda a proxima decisao.",
    },
    landing: {
      eyebrow: "Planos",
      title: "Entre pelo diagnostico. Continue pelo lucro.",
      subtitle:
        "Primeiro, entenda o que pede acao. Depois escolha o caminho certo para defender verba ou crescer com mais seguranca.",
      cardTitle: publishedOffers.lucro.label,
      cardSubtitle: "Plano principal para decidir melhor onde investir",
      bullets: [
        `${publishedOffers.diagnostico.label} por ${publishedOffers.diagnostico.publicPrice}`,
        `${publishedOffers.protecao.label} por ${publishedOffers.protecao.publicPrice}`,
        `${publishedOffers.lucro.label} por ${publishedOffers.lucro.publicPrice}`,
      ],
      ctaLabel: dominantPublicCta,
    },
    entry: {
      eyebrow: "Diagnostico guiado",
      title: "Comece pelo primeiro passo certo.",
      subtitle:
        "Veja o que pede acao agora. Depois avance para Protecao ou Lucro quando a conta pedir defesa de verba ou mais decisao.",
      price: publishedOffers.diagnostico.publicPrice,
      chips: ["Primeiro passo", "Acao mais cedo"],
      desktopChip: "No computador, compare os caminhos com mais calma",
      supportTitle: `${publishedOffers.diagnostico.label} — ${publishedOffers.diagnostico.publicPrice}`,
      supportSubtitle:
        "Entrada orientada a valor para parar desperdicio cedo e abrir a proxima decisao com mais seguranca.",
      planId: "diagnostico",
      landingCtaLabel: dominantPublicCta,
      fullCtaLabel: dominantPublicCta,
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: publishedOffers[plan.id].publicPrice,
      period: "",
    })),
    scale: {
      eyebrow: publishedOffers.scale.label,
      title: "Para contas com mais dinheiro em jogo.",
      description:
        "Quando a verba sobe, um ajuste bom vale mais. Scale entra como ancora para operacoes maiores e conversa comercial sob medida.",
      gain: "Ancora a comparacao e abre a captura de cliente maior.",
      priceLabel: publishedOffers.scale.publicPrice,
      badge: "Captura maior",
      ctaLabel: allowedSecondaryCta,
      href: "/help",
    },
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Comece pelo diagnostico guiado",
      subtitle: "Abra o primeiro passo antes de escolher o caminho recorrente.",
      signupCtaLabel: dominantPublicCta,
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}
