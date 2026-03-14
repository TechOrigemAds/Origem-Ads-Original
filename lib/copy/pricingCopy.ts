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
    description: "Veja seu primeiro sinal do que está trazendo clientes no WhatsApp.",
    gain: "Entenda rápido o que merece atenção antes de investir mais.",
    features: [
      "Até 10 anúncios",
      "Leitura inicial da conta",
      "Sinal simples de possível desperdício",
    ],
    ctaLabel: "Começar grátis",
    href: "/signup?plan=diagnostico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Proteção",
    role: "Plano principal",
    description: "Pare de perder dinheiro com anúncios ruins.",
    gain: "Receba alertas claros sobre o que parar, ajustar ou observar primeiro.",
    badge: "Mais escolhido",
    featured: true,
    features: [
      "Até 25 anúncios",
      "Detector de dinheiro perdido",
      "Decisões simples: parar, ajustar ou aumentar",
      "Dashboard com a visão principal da conta",
    ],
    ctaLabel: "Começar agora",
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Lucro",
    role: "Mais contexto",
    description: "Veja também onde vale investir mais.",
    gain: "Acompanhe o que proteger e o que pode crescer com mais contexto.",
    features: [
      "Até 100 anúncios",
      "Tudo do plano Proteção",
      "Oportunidades de aumento",
      "Visão mais completa da conta",
    ],
    ctaLabel: "Assinar plano",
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
      title: "Veja valor primeiro. Continue só se fizer sentido.",
      subtitle:
        "O Origem Ads existe para mostrar onde você está perdendo dinheiro e o que está trazendo clientes no WhatsApp.",
      valueStatement:
        "Se você gasta com anúncios, descobrir um anúncio ruim cedo já pode pagar o Origem Ads.",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: plan.id === "diagnostico" ? "" : PRICING_PERIOD,
    })),
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Entre no fluxo principal sem complicar",
      subtitle: "Crie sua conta para abrir a primeira leitura.",
      signupCtaLabel: "Criar conta",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}
