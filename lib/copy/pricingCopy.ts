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
    name: "Diagnóstico",
    role: "Leitura inicial",
    description: "Veja seu primeiro diagnóstico antes de complicar o resto.",
    gain: "Entenda quais anúncios trazem conversa e quais pedem revisão.",
    features: [
      "Até 10 anúncios",
      "Primeira leitura da conta",
      "Sinal simples de possível desperdício",
    ],
    ctaLabel: "Ver meu diagnóstico",
    href: "/signup?plan=diagnostico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Proteção",
    role: "Plano principal",
    description: "Para quem quer parar desperdício cedo.",
    gain: "Receba leitura clara do que ajustar, parar ou acompanhar primeiro.",
    badge: "Mais escolhido",
    featured: true,
    features: [
      "Até 25 anúncios",
      "Detector de dinheiro perdido",
      "Decisões simples: parar, ajustar ou aumentar",
      "Acompanhamento principal da conta",
    ],
    ctaLabel: "Quero mais clareza",
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Lucro",
    role: "Mais contexto",
    description: "Para quem quer acompanhar com mais contexto.",
    gain: "Veja também onde pode crescer com mais segurança ao longo do tempo.",
    features: [
      "Até 100 anúncios",
      "Tudo do plano Proteção",
      "Oportunidades de aumento",
      "Visão mais completa da conta",
    ],
    ctaLabel: "Quero acompanhar melhor",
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
      title: "Comece vendo o que merece atenção.",
      subtitle:
        "Primeiro você vê o diagnóstico. Depois decide se quer acompanhar com mais contexto e mais clareza.",
      valueStatement:
        "Se você anuncia toda semana, descobrir um anúncio ruim cedo já ajuda a proteger sua verba.",
    },
    landing: {
      eyebrow: "Desbloqueie a visão completa",
      title: "Origem Ads",
      subtitle:
        "Comece vendo sua primeira leitura. Continue se quiser acompanhar suas campanhas com mais clareza.",
      cardTitle: "Origem Ads",
      cardSubtitle: "Leitura inicial + acompanhamento + decisões claras",
      bullets: [
        "Primeira leitura da conta",
        "Acompanhamento principal",
        "Decisões claras: parar, ajustar ou aumentar",
        "Leitura do que merece seu dinheiro",
      ],
      ctaLabel: "Ver meu diagnóstico",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: plan.id === "diagnostico" ? "" : PRICING_PERIOD,
    })),
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Entre no fluxo principal sem complicar",
      subtitle: "Crie sua conta para abrir sua primeira leitura.",
      signupCtaLabel: "Ver meu diagnóstico",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}
