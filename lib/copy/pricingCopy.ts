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
      diagnostico: "Gratis",
      protecao: "R$197",
      lucro: "R$397",
    },
  },
  emerging: {
    label: "Paises emergentes",
    prices: {
      diagnostico: "Gratis",
      protecao: "$39",
      lucro: "$69",
    },
  },
  us: {
    label: "Estados Unidos",
    prices: {
      diagnostico: "Gratis",
      protecao: "$59",
      lucro: "$119",
    },
  },
  eu: {
    label: "Europa",
    prices: {
      diagnostico: "Gratis",
      protecao: "EUR 55",
      lucro: "EUR 109",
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
    name: "Diagnostico",
    role: "Provar valor",
    description: "Descubra se seus anuncios estao dando lucro ou prejuizo.",
    gain: "Veja rapido se a conta merece correcao antes de investir mais.",
    features: [
      "Ate 10 anuncios",
      "Leitura inicial da conta",
      "Detector de anuncios gastando sem retorno",
      "Visao simples do dashboard",
    ],
    ctaLabel: "Comecar gratis",
    href: "/signup",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Protecao",
    role: "Plano principal do MVP",
    description: "Pare de perder dinheiro com anuncios ruins.",
    gain: "Receba sinais claros para parar, ajustar ou aumentar sem adivinhar.",
    badge: "Mais escolhido",
    featured: true,
    features: [
      "Ate 25 anuncios",
      "Detector de dinheiro perdido",
      "Decisoes simples: parar, ajustar ou aumentar",
      "Dashboard de lucro",
      "Rastreamento de vendas",
      "Alertas basicos",
    ],
    ctaLabel: "Comecar agora",
    href: "/signup",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Lucro",
    role: "Plano acima",
    description: "Veja tambem onde vale investir mais.",
    gain: "Acompanhe o que proteger e o que pode crescer com mais contexto.",
    features: [
      "Ate 100 anuncios",
      "Tudo do Protecao",
      "Oportunidades de aumento",
      "Insights automaticos",
      "Prioridade no suporte",
      "Visao mais completa da conta",
    ],
    ctaLabel: "Assinar plano",
    href: "/signup",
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
        "O foco do Origem Ads no MVP e simples: mostrar onde voce esta perdendo dinheiro e o que merece ajuste.",
      valueStatement:
        "Se voce gasta com anuncios, descobrir apenas um anuncio ruim ja pode pagar o Origem Ads.",
      regionNote: `Valores exibidos para ${regionConfig.label}.`,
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
