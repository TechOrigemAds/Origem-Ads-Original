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
        title: "Decide better. Protect budget. Find profit.",
        subtitle:
          "The guided diagnosis shows the first move. Protection helps stop waste. Profit helps you invest better when it is time to grow.",
        valueStatement: "When money is easier to see, the next decision gets better.",
      },
      landing: {
        eyebrow: "Plans",
        title: "Start with diagnosis. Continue with profit.",
        subtitle:
          "First, see what needs action. Then choose the right path to protect budget or grow with more confidence.",
        cardSubtitle: "Primary plan for deciding where to invest",
        ctaLabel: "Start guided diagnosis",
      },
      entry: {
        eyebrow: "Guided diagnosis",
        title: "Start with the right first move.",
        subtitle:
          "See what needs action now. Then move into Protection or Profit when the account needs budget defense or stronger decisions.",
        chips: ["First move", "Action sooner"],
        desktopChip: "On desktop, compare the paths with more detail",
        supportSubtitle:
          "A value-led entry to stop waste early and open the next decision with more confidence.",
        landingCtaLabel: "Start guided diagnosis",
        fullCtaLabel: "Start guided diagnosis",
      },
      plans: {
        protecaoRole: "Protects budget",
        protecaoDescription: "Cuts waste before it grows.",
        protecaoGain: "Shows where to stop or adjust with more confidence.",
        protecaoBadge: "Recurring base",
        protecaoFeatures: [
          "Waste signals earlier",
          "Stop, adjust or scale without noise",
          "Follow the essential signals",
        ],
        lucroRole: "Primary plan",
        lucroDescription: "Decide better where to scale, adjust or stop.",
        lucroGain: "Shows where money works and where it slips away.",
        lucroBadge: "Primary plan",
        lucroFeatures: [
          "Everything in Protection",
          "More room to scale with confidence",
          "Stronger basis for better investment",
        ],
      },
      scale: {
        eyebrow: "Scale",
        title: "For accounts with more money at stake.",
        description:
          "When budget grows, a good adjustment matters more. Scale works as the anchor for larger operations and tailored sales conversations.",
        gain: "Anchors comparison and opens larger customer capture.",
      },
      scaleCta: "Contact sales",
      shortcuts: {
        title: "Start with guided diagnosis",
        subtitle: "Open the first step before choosing the recurring path.",
      },
    } as const;
  }

  if (locale === "es") {
    return {
      hero: {
        eyebrow: "Planes",
        title: "Decide mejor. Protege presupuesto. Busca lucro.",
        subtitle:
          "El diagnóstico guiado muestra el primer paso. Protección ayuda a frenar desperdicio. Lucro ayuda a invertir mejor cuando llega el momento de crecer.",
        valueStatement: "Cuando el dinero se ve mejor, la siguiente decisión mejora.",
      },
      landing: {
        eyebrow: "Planes",
        title: "Entra por el diagnóstico. Sigue por el lucro.",
        subtitle:
          "Primero, mira qué pide acción. Luego elige el camino correcto para defender presupuesto o crecer con más seguridad.",
        cardSubtitle: "Plan principal para decidir dónde invertir",
        ctaLabel: "Empezar diagnóstico guiado",
      },
      entry: {
        eyebrow: "Diagnóstico guiado",
        title: "Empieza por el primer paso correcto.",
        subtitle:
          "Mira qué pide acción ahora. Luego avanza a Protección o Lucro cuando la cuenta pida defender presupuesto o decidir mejor.",
        chips: ["Primer paso", "Acción más temprano"],
        desktopChip: "En computadora, compara los caminos con más calma",
        supportSubtitle:
          "Una entrada orientada a valor para frenar desperdicio temprano y abrir la siguiente decisión con más seguridad.",
        landingCtaLabel: "Empezar diagnóstico guiado",
        fullCtaLabel: "Empezar diagnóstico guiado",
      },
      plans: {
        protecaoRole: "Protege el presupuesto",
        protecaoDescription: "Corta desperdicio antes de que crezca.",
        protecaoGain: "Muestra dónde parar o ajustar con más seguridad.",
        protecaoBadge: "Base recurrente",
        protecaoFeatures: [
          "Señales de desperdicio más temprano",
          "Parar, ajustar o aumentar sin ruido",
          "Seguimiento de lo esencial",
        ],
        lucroRole: "Plan principal",
        lucroDescription: "Decide mejor dónde aumentar, ajustar o parar.",
        lucroGain: "Muestra dónde el dinero funciona y dónde se escapa.",
        lucroBadge: "Plan principal",
        lucroFeatures: [
          "Todo lo de Protección",
          "Más espacio para crecer con seguridad",
          "Más base para invertir mejor",
        ],
      },
      scale: {
        eyebrow: "Scale",
        title: "Para cuentas con más dinero en juego.",
        description:
          "Cuando el presupuesto sube, un buen ajuste vale más. Scale funciona como ancla para operaciones mayores y conversación comercial a medida.",
        gain: "Ancla la comparación y abre la captura de clientes mayores.",
      },
      scaleCta: "Hablar con el equipo",
      shortcuts: {
        title: "Empieza por el diagnóstico guiado",
        subtitle: "Abre el primer paso antes de elegir el camino recurrente.",
      },
    } as const;
  }

  return {
    hero: {
      eyebrow: "Planos",
      title: "Decida melhor. Proteja verba. Busque lucro.",
      subtitle:
        "O diagnóstico guiado mostra o primeiro passo. Proteção segura o dinheiro que escapa. Lucro ajuda a investir melhor quando chegar a hora de crescer.",
      valueStatement: "Dinheiro bem visto muda a próxima decisão.",
    },
    landing: {
      eyebrow: "Planos",
      title: "Entre pelo diagnóstico. Continue pelo lucro.",
      subtitle:
        "Primeiro, entenda o que pede ação. Depois escolha o caminho certo para defender verba ou crescer com mais segurança.",
      cardSubtitle: "Plano principal para decidir melhor onde investir",
      ctaLabel: dominantPublicCta,
    },
    entry: {
      eyebrow: "Diagnóstico guiado",
      title: "Comece pelo primeiro passo certo.",
      subtitle:
        "Veja o que pede ação agora. Depois avance para Proteção ou Lucro quando a conta pedir defesa de verba ou mais decisão.",
      chips: ["Primeiro passo", "Ação mais cedo"],
      desktopChip: "No computador, compare os caminhos com mais calma",
      supportSubtitle:
        "Entrada orientada a valor para parar desperdício cedo e abrir a próxima decisão com mais segurança.",
      landingCtaLabel: dominantPublicCta,
      fullCtaLabel: dominantPublicCta,
    },
    plans: {
      protecaoRole: "Protege a verba",
      protecaoDescription: "Corta desperdício antes que ele cresça.",
      protecaoGain: "Mostra onde parar ou ajustar com mais segurança.",
      protecaoBadge: "Base recorrente",
      protecaoFeatures: [
        "Sinais de desperdício mais cedo",
        "Parar, ajustar ou aumentar sem ruído",
        "Acompanhamento do essencial",
      ],
      lucroRole: "Plano principal",
      lucroDescription: "Decide melhor onde aumentar, ajustar ou parar.",
      lucroGain: "Mostra onde o dinheiro funciona e onde ele escapa.",
      lucroBadge: "Plano principal",
      lucroFeatures: [
        "Tudo do plano Proteção",
        "Mais espaço para aumentar com segurança",
        "Mais base para investir melhor",
      ],
    },
    scale: {
      eyebrow: "Scale",
      title: "Para contas com mais dinheiro em jogo.",
      description:
        "Quando a verba sobe, um ajuste bom vale mais. Scale entra como âncora para operações maiores e conversa comercial sob medida.",
      gain: "Ancoragem de preço para capturar operações maiores.",
    },
    scaleCta: allowedSecondaryCta,
    shortcuts: {
      title: "Comece pelo diagnóstico guiado",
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
