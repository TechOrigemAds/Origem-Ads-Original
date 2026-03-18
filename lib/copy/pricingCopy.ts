import { detectCommercialBucket, type CommercialBucket, type CommercialPlan } from "@/lib/billingConfig";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import {
  getPublishedCommercialTruth,
  siteCommercialConstitution,
} from "@/lib/copy/siteCommercialConstitution";
import { normalizeLocale, type SiteLocale } from "@/lib/locale";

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
const allowedSecondaryCta = siteCommercialConstitution.ctaRules.allowedSecondaryCtas[0];

function getPricingLocaleCopy(locale: SiteLocale) {
  if (locale === "en") {
    return {
      hero: {
        eyebrow: "Plans",
        title: "See which ads bring customers.",
        subtitle:
          "And which ones just make you spend. Before you invest more, understand what is already happening.",
        valueStatement: "Clarity changes the next decision.",
      },
      landing: {
        eyebrow: "Plans",
        title: "Start by seeing what is working.",
        subtitle:
          "First, see what needs action. Then choose the right path to protect your investment or grow with more confidence.",
        cardSubtitle: "Main plan for deciding where to invest better",
        ctaLabel: "See my diagnosis",
      },
      entry: {
        eyebrow: "First step",
        title: "See what is working today.",
        subtitle:
          "Understand what needs action now. Then move into Protection or Profit when the account needs more control or more clarity.",
        chips: ["First step", "More clarity"],
        desktopChip: "On desktop, compare the paths with more detail",
        supportSubtitle:
          "A simple entry point to see what to adjust before investing more.",
        landingCtaLabel: "See my diagnosis",
        fullCtaLabel: "See my diagnosis",
      },
      plans: {
        protecaoRole: "Protects your investment",
        protecaoDescription: "Stop wasting money.",
        protecaoGain: "Shows where to stop or adjust with more confidence.",
        protecaoBadge: "Recurring base",
        protecaoFeatures: [
          "Waste signals earlier",
          "Stop, adjust or increase without noise",
          "Follow the essentials",
        ],
        lucroRole: "Main plan",
        lucroDescription: "Invest better in what is already working.",
        lucroGain: "Shows where money works and where it slips away.",
        lucroBadge: "Main plan",
        lucroFeatures: [
          "Everything in Protection",
          "More clarity to grow with confidence",
          "A stronger base for better investment",
        ],
      },
      scale: {
        eyebrow: "Scale",
        title: "More money at stake needs more care.",
        description:
          "When investment grows, mistakes get more expensive. Scale is for larger operations and tailored decisions.",
        gain: "More precision for larger operations.",
      },
      scaleCta: "Contact sales",
      shortcuts: {
        title: "Start by seeing",
        subtitle: "Open the first step before choosing the recurring path.",
      },
    } as const;
  }

  if (locale === "es") {
    return {
      hero: {
        eyebrow: "Planes",
        title: "Ve qué anuncios traen clientes.",
        subtitle:
          "Y cuáles solo te hacen gastar. Antes de invertir más, entiende lo que ya está pasando.",
        valueStatement: "La claridad cambia la próxima decisión.",
      },
      landing: {
        eyebrow: "Planes",
        title: "Empieza viendo qué está funcionando.",
        subtitle:
          "Primero, mira qué pide acción. Después elige el camino correcto para proteger tu inversión o crecer con más seguridad.",
        cardSubtitle: "Plan principal para decidir mejor dónde invertir",
        ctaLabel: "Ver mi diagnóstico",
      },
      entry: {
        eyebrow: "Primer paso",
        title: "Ve qué está funcionando hoy.",
        subtitle:
          "Entiende qué necesita acción ahora. Después avanza a Protección o Lucro cuando la cuenta necesite más control o más claridad.",
        chips: ["Primer paso", "Más claridad"],
        desktopChip: "En computadora, compara los caminos con más detalle",
        supportSubtitle:
          "Una entrada simple para ver qué ajustar antes de invertir más.",
        landingCtaLabel: "Ver mi diagnóstico",
        fullCtaLabel: "Ver mi diagnóstico",
      },
      plans: {
        protecaoRole: "Protege tu inversión",
        protecaoDescription: "Deja de desperdiciar dinero.",
        protecaoGain: "Muestra dónde parar o ajustar con más seguridad.",
        protecaoBadge: "Base recurrente",
        protecaoFeatures: [
          "Señales de desperdicio más temprano",
          "Parar, ajustar o aumentar sin ruido",
          "Seguimiento de lo esencial",
        ],
        lucroRole: "Plan principal",
        lucroDescription: "Invierte mejor en lo que ya funciona.",
        lucroGain: "Muestra dónde el dinero funciona y dónde se escapa.",
        lucroBadge: "Plan principal",
        lucroFeatures: [
          "Todo lo de Protección",
          "Más claridad para crecer con seguridad",
          "Más base para invertir mejor",
        ],
      },
      scale: {
        eyebrow: "Scale",
        title: "Más dinero en juego pide más cuidado.",
        description:
          "Cuando la inversión aumenta, los errores salen más caros. Scale es para operaciones mayores y decisiones a medida.",
        gain: "Más precisión para operaciones mayores.",
      },
      scaleCta: "Hablar con el equipo",
      shortcuts: {
        title: "Empieza viendo",
        subtitle: "Abre el primer paso antes de elegir el camino recurrente.",
      },
    } as const;
  }

  return {
    hero: {
      eyebrow: "Planos",
      title: "Veja quais anúncios trazem clientes.",
      subtitle:
        "E quais só fazem você gastar. Antes de investir mais, entenda o que já está acontecendo.",
      valueStatement: "Clareza muda a próxima decisão.",
    },
    landing: {
      eyebrow: "Planos",
      title: "Comece vendo o que está funcionando.",
      subtitle:
        "Primeiro, veja o que pede ação. Depois escolha o caminho certo para proteger seu investimento ou crescer com mais segurança.",
      cardSubtitle: "Plano principal para decidir melhor onde investir",
      ctaLabel: "Ver meu diagnóstico",
    },
    entry: {
      eyebrow: "Primeiro passo",
      title: "Veja o que está funcionando hoje.",
      subtitle:
        "Entenda o que precisa de ação agora. Depois avance para Proteção ou Lucro quando a conta pedir mais controle ou mais clareza.",
      chips: ["Primeiro passo", "Mais clareza"],
      desktopChip: "No computador, compare os caminhos com mais detalhe",
      supportSubtitle:
        "Uma entrada simples para ver o que ajustar antes de investir mais.",
      landingCtaLabel: "Ver meu diagnóstico",
      fullCtaLabel: "Ver meu diagnóstico",
    },
    plans: {
      protecaoRole: "Protege seu investimento",
      protecaoDescription: "Pare de desperdiçar dinheiro.",
      protecaoGain: "Mostra onde parar ou ajustar com mais segurança.",
      protecaoBadge: "Base recorrente",
      protecaoFeatures: [
        "Sinais de desperdício mais cedo",
        "Parar, ajustar ou aumentar sem ruído",
        "Acompanhamento do essencial",
      ],
      lucroRole: "Plano principal",
      lucroDescription: "Invista melhor no que já funciona.",
      lucroGain: "Mostra onde o dinheiro funciona e onde ele escapa.",
      lucroBadge: "Plano principal",
      lucroFeatures: [
        "Tudo do plano Proteção",
        "Mais clareza para crescer com segurança",
        "Mais base para investir melhor",
      ],
    },
    scale: {
      eyebrow: "Scale",
      title: "Mais dinheiro em jogo pede mais cuidado.",
      description:
        "Quando o investimento aumenta, os erros ficam mais caros. Scale é para operações maiores e decisões sob medida.",
      gain: "Mais precisão para operações maiores.",
    },
    scaleCta: allowedSecondaryCta,
    shortcuts: {
      title: "Comece vendo",
      subtitle: "Abra o primeiro passo antes de escolher o caminho recorrente.",
    },
  } as const;
}

export function getPricingPresentation(params?: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
  locale?: SiteLocale | string | null;
}): PricingPresentation {
  const locale = normalizeLocale(params?.locale);
  const sharedCopy = getSharedCopy(locale);
  const region = detectCommercialBucket({
    countryCode: params?.countryCode,
    acceptLanguage: params?.acceptLanguage,
  });
  const localeCopy = getPricingLocaleCopy(locale);
  const publishedTruth = getPublishedCommercialTruth(region);

  const plans: PricingPlanView[] = [
    {
      id: "protecao",
      name: publishedTruth.protecao.label,
      role: localeCopy.plans.protecaoRole,
      description: localeCopy.plans.protecaoDescription,
      gain: localeCopy.plans.protecaoGain,
      price: publishedTruth.protecao.publicPrice,
      period: "",
      badge: localeCopy.plans.protecaoBadge,
      features: localeCopy.plans.protecaoFeatures,
      href: "/signup?plan=protecao",
      ctaLabel: localeCopy.entry.fullCtaLabel,
      className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
    },
    {
      id: "lucro",
      name: publishedTruth.lucro.label,
      role: localeCopy.plans.lucroRole,
      description: localeCopy.plans.lucroDescription,
      gain: localeCopy.plans.lucroGain,
      price: publishedTruth.lucro.publicPrice,
      period: "",
      badge: localeCopy.plans.lucroBadge,
      featured: true,
      features: localeCopy.plans.lucroFeatures,
      href: "/signup?plan=lucro",
      ctaLabel: localeCopy.entry.fullCtaLabel,
      className: "border-white/10 bg-white/[0.03]",
    },
  ];

  return {
    hero: localeCopy.hero,
    landing: {
      eyebrow: localeCopy.landing.eyebrow,
      title: localeCopy.landing.title,
      subtitle: localeCopy.landing.subtitle,
      cardTitle: publishedTruth.lucro.label,
      cardSubtitle: localeCopy.landing.cardSubtitle,
      bullets: [
        `${publishedTruth.diagnostico.label} por ${publishedTruth.diagnostico.publicPrice}`,
        `${publishedTruth.protecao.label} por ${publishedTruth.protecao.publicPrice}`,
        `${publishedTruth.lucro.label} por ${publishedTruth.lucro.publicPrice}`,
      ],
      ctaLabel: localeCopy.landing.ctaLabel,
    },
    entry: {
      eyebrow: localeCopy.entry.eyebrow,
      title: localeCopy.entry.title,
      subtitle: localeCopy.entry.subtitle,
      price: publishedTruth.diagnostico.publicPrice,
      chips: localeCopy.entry.chips,
      desktopChip: localeCopy.entry.desktopChip,
      supportTitle: `${publishedTruth.diagnostico.label} - ${publishedTruth.diagnostico.publicPrice}`,
      supportSubtitle: localeCopy.entry.supportSubtitle,
      planId: "diagnostico",
      landingCtaLabel: localeCopy.entry.landingCtaLabel,
      fullCtaLabel: localeCopy.entry.fullCtaLabel,
    },
    plans,
    scale: {
      eyebrow: localeCopy.scale.eyebrow,
      title: localeCopy.scale.title,
      description: localeCopy.scale.description,
      gain: localeCopy.scale.gain,
      priceLabel: publishedTruth.scale.publicPrice,
      badge: locale === "en" ? "Larger capture" : locale === "es" ? "Captura mayor" : "Captura maior",
      ctaLabel: localeCopy.scaleCta,
      href: "/help",
    },
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: localeCopy.shortcuts.title,
      subtitle: localeCopy.shortcuts.subtitle,
      signupCtaLabel: localeCopy.entry.fullCtaLabel,
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}
