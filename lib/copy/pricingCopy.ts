import { sharedCopy } from "@/lib/copy/sharedCopy";

export type PricingRegion = "br" | "emerging" | "us" | "eu";
export type PricingPlanId = "diagnostico" | "protecao" | "lucro";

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
    regionNote: string;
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

const PRICING_PERIOD = "/ mes";

const REGION_COUNTRY_GROUPS: Record<Exclude<PricingRegion, "emerging">, Set<string>> = {
  br: new Set(["BR"]),
  us: new Set(["US", "CA", "AU", "NZ", "SG"]),
  eu: new Set([
    "AT",
    "BE",
    "BG",
    "CH",
    "CY",
    "CZ",
    "DE",
    "DK",
    "EE",
    "ES",
    "FI",
    "FR",
    "GB",
    "GR",
    "HR",
    "HU",
    "IE",
    "IS",
    "IT",
    "LT",
    "LU",
    "LV",
    "MT",
    "NL",
    "NO",
    "PL",
    "PT",
    "RO",
    "SE",
    "SI",
    "SK",
  ]),
};

export const pricingRegionMap: Record<PricingRegion, RegionPricing> = {
  br: {
    label: "Brasil",
    prices: {
      diagnostico: "Grátis",
      protecao: "R$197",
      lucro: "R$397",
    },
  },
  emerging: {
    label: "Países emergentes",
    prices: {
      diagnostico: "Grátis",
      protecao: "$39",
      lucro: "$69",
    },
  },
  us: {
    label: "Estados Unidos",
    prices: {
      diagnostico: "Grátis",
      protecao: "$59",
      lucro: "$119",
    },
  },
  eu: {
    label: "Europa",
    prices: {
      diagnostico: "Grátis",
      protecao: "€55",
      lucro: "€109",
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
    role: "Provar valor",
    description: "Descubra se seus anúncios estão dando lucro ou prejuízo.",
    gain: "Veja rápido se a conta merece correção antes de investir mais.",
    features: [
      "Até 10 anúncios",
      "Leitura inicial da conta",
      "Detector de anúncios gastando sem retorno",
      "Visão simples do dashboard",
    ],
    ctaLabel: "Começar grátis",
    href: "/signup?plan=diagnostico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Proteção",
    role: "Plano principal do MVP",
    description: "Pare de perder dinheiro com anúncios ruins.",
    gain: "Receba alertas claros para parar anúncios que gastam sem trazer vendas.",
    badge: "Mais escolhido",
    featured: true,
    features: [
      "Até 25 anúncios",
      "Detector de dinheiro perdido",
      "Decisões simples: parar, ajustar ou aumentar",
      "Dashboard de lucro",
      "Rastreamento de vendas",
      "Alertas básicos",
    ],
    ctaLabel: "Começar agora",
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Lucro",
    role: "Plano acima",
    description: "Veja também onde vale investir mais.",
    gain: "Acompanhe o que proteger e o que pode crescer com mais contexto.",
    features: [
      "Até 100 anúncios",
      "Tudo do plano Proteção",
      "Oportunidades de aumento",
      "Insights automáticos",
      "Prioridade no suporte",
      "Visão mais completa da conta",
    ],
    ctaLabel: "Assinar plano",
    href: "/signup?plan=lucro",
    className: "border-white/10 bg-white/[0.03]",
  },
];

function detectPricingRegion(params: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): PricingRegion {
  const normalizedCountryCode = params.countryCode?.trim().toUpperCase();

  if (normalizedCountryCode) {
    if (REGION_COUNTRY_GROUPS.br.has(normalizedCountryCode)) {
      return "br";
    }

    if (REGION_COUNTRY_GROUPS.us.has(normalizedCountryCode)) {
      return "us";
    }

    if (REGION_COUNTRY_GROUPS.eu.has(normalizedCountryCode)) {
      return "eu";
    }

    return "emerging";
  }

  const normalizedLanguage = params.acceptLanguage?.toLowerCase() ?? "";

  if (normalizedLanguage.includes("pt-br")) {
    return "br";
  }

  if (normalizedLanguage.includes("en-us")) {
    return "us";
  }

  if (
    normalizedLanguage.includes("pt-pt") ||
    normalizedLanguage.includes("en-gb") ||
    normalizedLanguage.includes("de") ||
    normalizedLanguage.includes("fr") ||
    normalizedLanguage.includes("it") ||
    normalizedLanguage.includes("nl") ||
    normalizedLanguage.includes("es-es")
  ) {
    return "eu";
  }

  if (normalizedLanguage.startsWith("en")) {
    return "us";
  }

  if (normalizedLanguage.startsWith("es")) {
    return "emerging";
  }

  return "br";
}

export function getPricingPresentation(params?: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): PricingPresentation {
  const region = detectPricingRegion({
    countryCode: params?.countryCode,
    acceptLanguage: params?.acceptLanguage,
  });
  const regionConfig = pricingRegionMap[region];

  return {
    hero: {
      eyebrow: sharedCopy.navigation.plans,
      title: "Escolha o plano que cabe no seu momento",
      subtitle:
        "O foco do Origem Ads no MVP é simples: mostrar onde você está perdendo dinheiro e o que merece ajuste.",
      valueStatement:
        "Se você gasta com anúncios, descobrir apenas um anúncio ruim já pode pagar o Origem Ads.",
      regionNote: "Valores exibidos para sua região.",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: plan.id === "diagnostico" ? "" : PRICING_PERIOD,
    })),
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Entre no fluxo principal sem complicar",
      subtitle:
        "Crie sua conta para abrir a primeira leitura. Se quiser entender o produto antes, veja a ajuda.",
      signupCtaLabel: "Criar conta",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}
