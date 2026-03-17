import { detectCommercialBucket, type CommercialBucket, type CommercialPlan } from "@/lib/billingConfig";
import { sharedCopy } from "@/lib/copy/sharedCopy";
import {
  getPublishedCommercialTruth,
  siteCommercialConstitution,
} from "@/lib/copy/siteCommercialConstitution";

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

function getScaleCtaByRegion(region: PricingRegion) {
  if (region === "us" || region === "emerging") {
    return "Contact sales";
  }

  return allowedSecondaryCta;
}

export function getPricingPresentation(params?: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): PricingPresentation {
  const region = detectCommercialBucket({
    countryCode: params?.countryCode,
    acceptLanguage: params?.acceptLanguage,
  });
  const publishedTruth = getPublishedCommercialTruth(region);

  const plans: PricingPlanView[] = [
    {
      id: "protecao",
      name: publishedTruth.protecao.label,
      role: "Protege a verba",
      description: "Corta desperdicio antes que ele cresca.",
      gain: "Mostra onde parar ou ajustar com mais seguranca.",
      price: publishedTruth.protecao.publicPrice,
      period: "",
      badge: "Base recorrente",
      features: [
        "Sinais de desperdicio mais cedo",
        "Parar, ajustar ou aumentar sem ruido",
        "Acompanhamento do essencial",
      ],
      href: "/signup?plan=protecao",
      ctaLabel: dominantPublicCta,
      className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
    },
    {
      id: "lucro",
      name: publishedTruth.lucro.label,
      role: "Plano principal",
      description: "Decide melhor onde aumentar, ajustar ou parar.",
      gain: "Mostra onde o dinheiro funciona e onde ele escapa.",
      price: publishedTruth.lucro.publicPrice,
      period: "",
      badge: "Plano principal",
      featured: true,
      features: [
        "Tudo do plano Protecao",
        "Mais espaco para aumentar com seguranca",
        "Mais base para investir melhor",
      ],
      href: "/signup?plan=lucro",
      ctaLabel: dominantPublicCta,
      className: "border-white/10 bg-white/[0.03]",
    },
  ];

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
      cardTitle: publishedTruth.lucro.label,
      cardSubtitle: "Plano principal para decidir melhor onde investir",
      bullets: [
        `${publishedTruth.diagnostico.label} por ${publishedTruth.diagnostico.publicPrice}`,
        `${publishedTruth.protecao.label} por ${publishedTruth.protecao.publicPrice}`,
        `${publishedTruth.lucro.label} por ${publishedTruth.lucro.publicPrice}`,
      ],
      ctaLabel: dominantPublicCta,
    },
    entry: {
      eyebrow: publishedTruth.diagnostico.label,
      title: "Comece pelo primeiro passo certo.",
      subtitle:
        "Veja o que pede acao agora. Depois avance para Protecao ou Lucro quando a conta pedir defesa de verba ou mais decisao.",
      price: publishedTruth.diagnostico.publicPrice,
      chips: ["Primeiro passo", "Acao mais cedo"],
      desktopChip: "No computador, compare os caminhos com mais calma",
      supportTitle: `${publishedTruth.diagnostico.label} - ${publishedTruth.diagnostico.publicPrice}`,
      supportSubtitle:
        "Entrada orientada a valor para parar desperdicio cedo e abrir a proxima decisao com mais seguranca.",
      planId: "diagnostico",
      landingCtaLabel: dominantPublicCta,
      fullCtaLabel: dominantPublicCta,
    },
    plans,
    scale: {
      eyebrow: publishedTruth.scale.label,
      title: "Para contas com mais dinheiro em jogo.",
      description:
        "Quando a verba sobe, um ajuste bom vale mais. Scale entra como ancora para operacoes maiores e conversa comercial sob medida.",
      gain: "Ancora a comparacao e abre a captura de cliente maior.",
      priceLabel: publishedTruth.scale.publicPrice,
      badge: "Captura maior",
      ctaLabel: getScaleCtaByRegion(region),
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
