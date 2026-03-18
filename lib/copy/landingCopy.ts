import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;
const secondaryCta = siteCommercialConstitution.ctaRules.allowedSecondaryCtas[0];

export type LandingCopy = {
  navbar: {
    links: Array<{ href: string; label: string }>;
    loginLabel: string;
    signupLabel: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    primaryCtaLabel: string;
    microcopy: string;
    previewItems: Array<{ label: string; value: string; description: string }>;
  };
  proof: {
    title: string;
    subtitle: string;
    items: Array<{
      kind: "best" | "waste" | "action";
      title: string;
      body: string;
    }>;
    ctaLabel: string;
  };
  howItWorks: {
    title: string;
    steps: Array<{ number: string; title: string }>;
  };
  plans: {
    title: string;
    subtitle: string;
    items: Array<{
      kind: "diagnostico" | "protecao" | "lucro";
      title: string;
      description: string;
      ctaLabel: string;
      href: string;
      featured?: boolean;
    }>;
    scaleText: string;
    scaleHref: string;
  };
  // legacy/unused fields kept optional for compatibility with other components
  pain?: unknown;
  product?: unknown;
  valueProof?: unknown;
  finalCta?: unknown;
  mockup?: unknown;
};

const landingCopy: LandingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#planos", label: "Planos" },
    ],
    loginLabel: "Entrar",
    signupLabel: dominantPublicCta,
  },
  hero: {
    eyebrow: "Para quem anuncia e vende pelo WhatsApp",
    title: "Descubra o que traz cliente. Corte o desperdício.",
    subtitle: "O Origem Ads mostra quais anúncios pedem pausa, ajuste ou aumento.",
    primaryCtaLabel: dominantPublicCta,
    microcopy: "Primeiro sinal em poucos minutos.",
    previewItems: [
      {
        label: "Melhor sinal",
        value: "Promo Maio",
        description: "Mais conversa qualificada",
      },
      {
        label: "Maior desperdício",
        value: "Criativo 1",
        description: "Muito clique, pouca conversa",
      },
      {
        label: "Ação sugerida",
        value: "Ajustar Criativo 1",
        description: "Antes de aumentar verba",
      },
    ],
  },
  proof: {
    title: "Seu primeiro sinal",
    subtitle: "Veja o que merece atenção antes de investir mais.",
    items: [
      { kind: "best", title: "Melhor sinal", body: "Promo Maio trouxe mais conversa qualificada." },
      { kind: "waste", title: "Maior desperdício", body: "Criativo 1 chamou clique, mas quase não virou conversa." },
      { kind: "action", title: "O que fazer agora", body: "Ajuste Criativo 1 antes de aumentar verba." },
    ],
    ctaLabel: "Ver análise completa",
  },
  howItWorks: {
    title: "Conecte. Veja. Decida.",
    steps: [
      { number: "1", title: "Conecte suas campanhas" },
      { number: "2", title: "Veja o primeiro sinal" },
      { number: "3", title: "Decida onde pausar, ajustar ou aumentar" },
    ],
  },
  plans: {
    title: "Comece pelo diagnóstico. Continue com clareza.",
    subtitle:
      "Primeiro veja o sinal. Depois escolha o caminho certo para proteger verba ou buscar mais lucro.",
    items: [
      {
        kind: "diagnostico",
        title: "Diagnóstico guiado",
        description: "Entrada para ver o que pede ação agora.",
        ctaLabel: dominantPublicCta,
        href: "/signup?plan=diagnostico",
      },
      {
        kind: "protecao",
        title: "Proteção",
        description: "Para cortar desperdício antes que ele cresça.",
        ctaLabel: "Escolher Proteção",
        href: "/signup?plan=protecao",
      },
      {
        kind: "lucro",
        title: "Lucro",
        description: "Para decidir melhor onde aumentar, ajustar ou parar.",
        ctaLabel: "Escolher Lucro",
        href: "/signup?plan=lucro",
        featured: true,
      },
    ],
    scaleText: "Para operações maiores, fale com a equipe.",
    scaleHref: "/contact",
  },
};

const enLandingCopy: LandingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "How it works" },
      { href: "#planos", label: "Plans" },
    ],
    loginLabel: "Sign in",
    signupLabel: "Start guided diagnosis",
  },
  hero: {
    eyebrow: "For teams that sell on WhatsApp",
    title: "See what brings customers. Cut waste fast.",
    subtitle: "Origem Ads shows which ads to pause, adjust, or scale.",
    primaryCtaLabel: "Start guided diagnosis",
    microcopy: "First signal in minutes.",
    previewItems: [
      { label: "Best signal", value: "May Promo", description: "More qualified chats" },
      { label: "Biggest waste", value: "Creative 1", description: "Many clicks, few chats" },
      { label: "Suggested action", value: "Adjust Creative 1", description: "Before adding budget" },
    ],
  },
  proof: {
    title: "Your first signal",
    subtitle: "See what needs attention before you spend more.",
    items: [
      { kind: "best", title: "Best signal", body: "May Promo drives more qualified chats." },
      { kind: "waste", title: "Biggest waste", body: "Creative 1 attracts clicks but barely turns into chats." },
      { kind: "action", title: "Do this now", body: "Adjust Creative 1 before increasing spend." },
    ],
    ctaLabel: "See full analysis",
  },
  howItWorks: {
    title: "Connect. See. Decide.",
    steps: [
      { number: "1", title: "Connect your campaigns" },
      { number: "2", title: "See the first signal" },
      { number: "3", title: "Decide to pause, adjust, or scale" },
    ],
  },
  plans: {
    title: "Start with the diagnosis. Continue with clarity.",
    subtitle:
      "First see the signal. Then choose the path to protect budget or pursue more profit.",
    items: [
      {
        kind: "diagnostico",
        title: "Guided diagnosis",
        description: "Entry to see what needs action now.",
        ctaLabel: "Start guided diagnosis",
        href: "/signup?plan=diagnostico",
      },
      {
        kind: "protecao",
        title: "Protection",
        description: "To cut waste before it grows.",
        ctaLabel: "Choose Protection",
        href: "/signup?plan=protecao",
      },
      {
        kind: "lucro",
        title: "Profit",
        description: "To decide better where to scale, adjust, or stop.",
        ctaLabel: "Choose Profit",
        href: "/signup?plan=lucro",
        featured: true,
      },
    ],
    scaleText: "For larger operations, talk to the team.",
    scaleHref: "/contact",
  },
};

const esLandingCopy: LandingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Cómo funciona" },
      { href: "#planos", label: "Planes" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Empezar diagnóstico guiado",
  },
  hero: {
    eyebrow: "Para quien vende por WhatsApp",
    title: "Descubre qué trae clientes. Corta el desperdicio.",
    subtitle: "Origem Ads muestra qué anuncios pausar, ajustar o escalar.",
    primaryCtaLabel: "Empezar diagnóstico guiado",
    microcopy: "Primera señal en minutos.",
    previewItems: [
      { label: "Mejor señal", value: "Promo Mayo", description: "Más conversación calificada" },
      { label: "Mayor desperdicio", value: "Creativo 1", description: "Mucho clic, poca conversación" },
      { label: "Acción sugerida", value: "Ajustar Creativo 1", description: "Antes de subir inversión" },
    ],
  },
  proof: {
    title: "Tu primera señal",
    subtitle: "Ve qué merece atención antes de invertir más.",
    items: [
      { kind: "best", title: "Mejor señal", body: "Promo Mayo trajo más conversación calificada." },
      { kind: "waste", title: "Mayor desperdicio", body: "Creativo 1 atrajo clic, pero casi no viró conversación." },
      { kind: "action", title: "Qué hacer ahora", body: "Ajusta Creativo 1 antes de subir inversión." },
    ],
    ctaLabel: "Ver análisis completo",
  },
  howItWorks: {
    title: "Conecta. Mira. Decide.",
    steps: [
      { number: "1", title: "Conecta tus campañas" },
      { number: "2", title: "Ve la primera señal" },
      { number: "3", title: "Decide dónde pausar, ajustar o aumentar" },
    ],
  },
  plans: {
    title: "Empieza por el diagnóstico. Sigue con claridad.",
    subtitle:
      "Primero ve la señal. Luego elige el camino para proteger presupuesto o buscar más lucro.",
    items: [
      {
        kind: "diagnostico",
        title: "Diagnóstico guiado",
        description: "Entrada para ver qué pide acción ahora.",
        ctaLabel: "Empezar diagnóstico guiado",
        href: "/signup?plan=diagnostico",
      },
      {
        kind: "protecao",
        title: "Protección",
        description: "Para cortar desperdicio antes de que crezca.",
        ctaLabel: "Elegir Protección",
        href: "/signup?plan=protecao",
      },
      {
        kind: "lucro",
        title: "Lucro",
        description: "Para decidir mejor dónde aumentar, ajustar o parar.",
        ctaLabel: "Elegir Lucro",
        href: "/signup?plan=lucro",
        featured: true,
      },
    ],
    scaleText: "Para operaciones mayores, habla con el equipo.",
    scaleHref: "/contact",
  },
};

const landingCopyByLocale: Record<SiteLocale, LandingCopy> = {
  "pt-BR": landingCopy,
  en: enLandingCopy,
  es: esLandingCopy,
};

export function getLandingCopy(locale: SiteLocale | string | null | undefined): LandingCopy {
  return landingCopyByLocale[normalizeLocale(locale)];
}
