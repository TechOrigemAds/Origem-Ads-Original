import {
  BILLING_BUCKET_CONFIG,
  detectCommercialBucket,
  type CommercialBucket,
  type CommercialPlan,
} from "@/lib/billingConfig";
import { sharedCopy } from "@/lib/copy/sharedCopy";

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

type RegionPricing = {
  label: string;
  prices: Record<PricingPlanId, string>;
};

const PRICING_PERIOD = "/ mês";

export const pricingRegionMap: Record<PricingRegion, RegionPricing> = {
  br: {
    label: BILLING_BUCKET_CONFIG.br.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.br.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.br.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.br.plans.lucro.displayPrice,
    },
  },
  emerging: {
    label: BILLING_BUCKET_CONFIG.emerging.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.emerging.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.emerging.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.emerging.plans.lucro.displayPrice,
    },
  },
  us: {
    label: BILLING_BUCKET_CONFIG.us.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.us.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.us.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.us.plans.lucro.displayPrice,
    },
  },
  eu: {
    label: BILLING_BUCKET_CONFIG.eu.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.eu.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.eu.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.eu.plans.lucro.displayPrice,
    },
  },
};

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
    name: "Diagnostico guiado",
    role: "Entrada",
    description: "Para ver o primeiro sinal sem custo.",
    gain: "Mostra por onde comecar sem chute.",
    badge: "Sem custo",
    features: [
      "Até 10 anúncios",
      "Primeiro sinal do que pede acao",
      "Entrada simples para a conta",
    ],
    ctaLabel: "Comecar diagnostico guiado",
    href: "/signup?plan=diagnostico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Proteção",
    role: "Protege a verba",
    description: "Para cortar desperdicio antes que ele cresca.",
    gain: "Mostra onde parar ou ajustar com seguranca.",
    badge: "Base recorrente",
    features: [
      "Até 25 anúncios",
      "Sinais de desperdicio mais cedo",
      "Parar, ajustar ou aumentar sem ruido",
      "Acompanhamento do essencial",
    ],
    ctaLabel: "Proteger minha verba",
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Lucro",
    role: "Plano principal",
    description: "Para decidir melhor onde aumentar, ajustar ou parar.",
    gain: "Mostra onde o dinheiro funciona e onde ele escapa.",
    badge: "Plano principal",
    featured: true,
    features: [
      "Até 100 anúncios",
      "Tudo do plano Protecao",
      "Mais espaco para aumentar com seguranca",
      "Mais sinais para decidir onde investir",
    ],
    ctaLabel: "Buscar mais lucro",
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
  const regionConfig = pricingRegionMap[region];

  return {
    hero: {
      eyebrow: sharedCopy.navigation.plans,
      title: "Proteja verba. Encontre lucro. Decida melhor.",
      subtitle:
        "Entre pelo diagnostico guiado. Continue com Protecao ou Lucro quando precisar parar desperdicio, ajustar campanha ou aumentar com mais seguranca.",
      valueStatement: "Um erro visto cedo custa menos.",
    },
    landing: {
      eyebrow: "Planos",
      title: "Do diagnostico ao lucro.",
      subtitle:
        "Comece pelo diagnostico guiado. Avance quando a conta pedir decisao, nao mais adivinhacao.",
      cardTitle: "Lucro",
      cardSubtitle: "Plano principal para decidir onde aumentar, ajustar ou parar",
      bullets: [
        "Diagnostico guiado para entrar sem custo",
        "Protecao para cortar desperdicio",
        "Lucro para decidir melhor onde investir",
      ],
      ctaLabel: "Ver meu diagnostico",
    },
    entry: {
      eyebrow: "Entrada",
      title: "Comece pelo diagnostico guiado.",
      subtitle:
        "Primeiro, veja o que esta pedindo acao. Depois escolha o caminho certo para proteger verba ou buscar mais lucro.",
      chips: ["Sem custo para comecar", "Uma decisao por vez"],
      desktopChip: "No computador, veja mais prova lado a lado",
      supportTitle: "Entre sem friccao.",
      supportSubtitle:
        "O diagnostico abre o primeiro sinal. Protecao e Lucro entram quando houver verba para defender ou dinheiro para ganhar.",
      planId: "diagnostico",
      landingCtaLabel: "Ver meu diagnostico",
      fullCtaLabel: "Comecar diagnostico guiado",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: plan.id === "diagnostico" ? "" : PRICING_PERIOD,
    })),
    scale: {
      eyebrow: "Scale",
      title: "Para contas com mais dinheiro em jogo.",
      description:
        "Quando o volume cresce, um bom ajuste vale mais. Scale entra para quem precisa decidir verba maior com acompanhamento dedicado.",
      gain: "Ancora a comparacao e abre espaco para operacao maior.",
      priceLabel: "100+ anuncios",
      badge: "Captura maior",
      ctaLabel: "Falar sobre Scale",
      href: "/help",
    },
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Entre pelo diagnostico guiado",
      subtitle: "Abra o primeiro sinal antes de escolher Protecao ou Lucro.",
      signupCtaLabel: "Comecar diagnostico guiado",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}
