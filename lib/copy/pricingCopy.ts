import {
  BILLING_BUCKET_CONFIG,
  detectCommercialBucket,
  type CommercialBucket,
} from "@/lib/billingConfig";
import { sharedCopy } from "@/lib/copy/sharedCopy";

export type PricingRegion = CommercialBucket;
export type PricingPlanId = "protecao" | "lucro";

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
  plans: PricingPlanView[];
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
      protecao: BILLING_BUCKET_CONFIG.br.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.br.plans.lucro.displayPrice,
    },
  },
  emerging: {
    label: BILLING_BUCKET_CONFIG.emerging.label,
    prices: {
      protecao: BILLING_BUCKET_CONFIG.emerging.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.emerging.plans.lucro.displayPrice,
    },
  },
  us: {
    label: BILLING_BUCKET_CONFIG.us.label,
    prices: {
      protecao: BILLING_BUCKET_CONFIG.us.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.us.plans.lucro.displayPrice,
    },
  },
  eu: {
    label: BILLING_BUCKET_CONFIG.eu.label,
    prices: {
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
    id: "protecao",
    name: "Proteção",
    role: "Essencial",
    description: "Ideal para começar",
    gain: "Veja o que ajustar, pausar ou acompanhar primeiro.",
    featured: true,
    features: [
      "7 dias grátis",
      "Até 10 anúncios ativos",
      "Radar de desempenho",
      "Veja quais anúncios geram vendas",
      "Identifique desperdícios rapidamente",
    ],
    ctaLabel: "Começar 7 dias grátis",
    href: "/signup?plan=protecao",
    className:
      "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Lucro",
    role: "Principal",
    description: "Para escalar com mais controle",
    gain: "Veja também onde aumentar com mais segurança.",
    features: [
      "Tudo do Plano Proteção, mais:",
      "Até 30 anúncios ativos",
      "Decida com mais segurança",
      "Suporte prioritário",
    ],
    ctaLabel: "Ver plano Lucro",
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
      title: "Veja o que merece seu dinheiro.",
      subtitle: "Escolha entre proteger sua verba ou crescer com mais contexto.",
      valueStatement: "Descobrir um anúncio ruim cedo já protege margem.",
    },
    landing: {
      eyebrow: "Planos",
      title: "Origem Ads",
      subtitle: "Dois planos. Duas decisões claras.",
      cardTitle: "Origem Ads",
      cardSubtitle: "Proteção para parar desperdício. Lucro para crescer melhor.",
      bullets: [
        "Leitura clara",
        "Decisão objetiva",
        "Ação rápida",
      ],
      ctaLabel: "Começar 7 dias grátis",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: PRICING_PERIOD,
    })),
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Entre no fluxo principal",
      subtitle: "Crie sua conta e abra sua primeira leitura.",
      signupCtaLabel: "Começar 7 dias grátis",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}