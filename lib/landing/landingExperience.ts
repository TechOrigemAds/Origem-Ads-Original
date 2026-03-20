import type { PricingPresentation } from "@/lib/copy/pricingCopy";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";
import type { LandingExperience } from "@/lib/landing/types";

type LandingLocaleCopy = Omit<LandingExperience, "locale" | "plans"> & {
  plans: {
    title: string;
    subtitle: string;
    protecaoTitle: string;
    protecaoDescription: string;
    protecaoCtaLabel: string;
    protecaoTrialBadge: string | null;
    protecaoFinePrint: string | null;
    lucroTitle: string;
    lucroDescription: string;
    lucroCtaLabel: string;
    lucroFinePrint: string | null;
  };
};

const ptBrCopy: LandingLocaleCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#planos", label: "Planos" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Ver minha primeira análise",
  },
  hero: {
    eyebrow: "Para quem quer parar de investir no escuro",
    title: "Veja o semáforo dos seus anúncios",
    subtitle:
      "Saiba o que escalar, ajustar ou cortar com base no que realmente traz clientes.",
    primaryCtaLabel: "Ver minha primeira análise",
    microcopy:
      "Primeira análise imediata. 7 dias para testar com seus dados. Cartão necessário. Cancele antes do 7º dia e não há cobrança.",
    primaryCtaIntent: "hero_primary",
    previewItems: [
      {
        label: "Instagram Ads",
        value: "🟢 Escalar",
        description: "Boa conversa por clique",
      },
      {
        label: "Criativo 1",
        value: "🔴 Cortar",
        description: "Muito clique, pouca conversa",
      },
      {
        label: "Google Produto X",
        value: "🟡 Ajustar",
        description: "Tem sinal, mas pede atenção",
      },
    ],
  },
  proof: {
    title: "Clique não é cliente",
    subtitle:
      "Sem clareza, você acaba insistindo no anúncio errado. Aqui você vê o que vale continuar, o que pede ajuste e o que precisa parar.",
    items: [
      {
        kind: "best",
        title: "Onde continuar",
        body: "Quando um anúncio traz cliente de verdade, você sabe onde vale investir mais.",
      },
      {
        kind: "waste",
        title: "Onde parar",
        body: "Quando gera clique mas não conversa, fica claro que é melhor cortar antes de perder mais.",
      },
      {
        kind: "action",
        title: "Onde ajustar",
        body: "Quando existe potencial, você entende o que mudar antes de aumentar investimento.",
      },
    ],
    secondaryCtaLabel: "Ver minha primeira análise",
    secondaryCtaIntent: "proof_secondary",
  },
  howItWorks: {
    title: "Conecte. Veja. Decida.",
    steps: [
      { number: "1", title: "Conecte suas campanhas" },
      { number: "2", title: "Receba sua primeira análise" },
      { number: "3", title: "Decida com mais segurança" },
    ],
  },
  plans: {
    title: "Escolha como acompanhar seus anúncios",
    subtitle: "Comece com seus dados e veja o que fazer antes de investir mais",
    protecaoTitle: "Proteção",
    protecaoDescription:
      "Para ver cedo o que pede atenção e evitar continuar investindo no lugar errado.",
    protecaoCtaLabel: "Começar 7 dias de teste",
    protecaoTrialBadge: "7 dias para testar",
    protecaoFinePrint:
      "Cartão necessário. Cancele antes do 7º dia e não há cobrança. Após 7 dias, a cobrança é automática.",
    lucroTitle: "Lucro",
    lucroDescription:
      "Inclui tudo do Proteção, com mais frequência, mais sinais e mais segurança para decidir onde aumentar investimento.",
    lucroCtaLabel: "Escolher Lucro",
    lucroFinePrint: "Cobrança mensal. Sem período gratuito.",
  },
  scale: {
    text: "Para operações maiores, fale com a equipe.",
    ctaLabel: "Falar com a equipe",
    ctaIntent: "scale_contact",
  },
};

const enCopy: LandingLocaleCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "How it works" },
      { href: "#planos", label: "Plans" },
    ],
    loginLabel: "Sign in",
    signupLabel: "See my first analysis",
  },
  hero: {
    eyebrow: "For teams that want to stop investing blindly",
    title: "See the traffic light for your ads",
    subtitle:
      "Know what to scale, adjust, or cut based on what is actually bringing customers.",
    primaryCtaLabel: "See my first analysis",
    microcopy:
      "Immediate first analysis. 7 days to test with your own data. Card required. Cancel before day 7 and you will not be charged.",
    primaryCtaIntent: "hero_primary",
    previewItems: [
      {
        label: "Instagram Ads",
        value: "🟢 Scale",
        description: "Strong chats per click",
      },
      {
        label: "Creative 1",
        value: "🔴 Cut",
        description: "Many clicks, few chats",
      },
      {
        label: "Google Product X",
        value: "🟡 Adjust",
        description: "There is signal, but it needs attention",
      },
    ],
  },
  proof: {
    title: "Clicks are not customers",
    subtitle:
      "Without clarity, you keep pushing the wrong ad. Here you see what is worth continuing, what needs adjustment, and what should stop.",
    items: [
      {
        kind: "best",
        title: "Where to continue",
        body: "When an ad brings real customer signal, you know where it makes sense to invest more.",
      },
      {
        kind: "waste",
        title: "Where to stop",
        body: "When it gets clicks but does not turn into chats, it becomes clear that it is better to cut before losing more.",
      },
      {
        kind: "action",
        title: "Where to adjust",
        body: "When there is potential, you understand what to change before increasing spend.",
      },
    ],
    secondaryCtaLabel: "See my first analysis",
    secondaryCtaIntent: "proof_secondary",
  },
  howItWorks: {
    title: "Connect. See. Decide.",
    steps: [
      { number: "1", title: "Connect your campaigns" },
      { number: "2", title: "Get your first analysis" },
      { number: "3", title: "Decide with more confidence" },
    ],
  },
  plans: {
    title: "Choose how to follow your ads",
    subtitle: "Start with your own data and see what to do before spending more",
    protecaoTitle: "Protection",
    protecaoDescription:
      "To see early what needs attention and avoid continuing to invest in the wrong place.",
    protecaoCtaLabel: "Start 7-day trial",
    protecaoTrialBadge: "7 days to test",
    protecaoFinePrint:
      "Card required. Cancel before day 7 and you will not be charged. After 7 days, billing starts automatically.",
    lucroTitle: "Profit",
    lucroDescription:
      "Includes everything in Protection, with more frequency, more signals, and more confidence to decide where to increase spend.",
    lucroCtaLabel: "Choose Profit",
    lucroFinePrint: "Monthly billing. No free trial.",
  },
  scale: {
    text: "For larger operations, talk to the team.",
    ctaLabel: "Talk to the team",
    ctaIntent: "scale_contact",
  },
};

const esCopy: LandingLocaleCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Cómo funciona" },
      { href: "#planos", label: "Planes" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Ver mi primer análisis",
  },
  hero: {
    eyebrow: "Para quien quiere dejar de invertir a ciegas",
    title: "Ve el semáforo de tus anuncios",
    subtitle:
      "Sabe qué escalar, ajustar o cortar según lo que realmente está trayendo clientes.",
    primaryCtaLabel: "Ver mi primer análisis",
    microcopy:
      "Primer análisis inmediato. 7 días para probar con tus propios datos. Tarjeta obligatoria. Cancela antes del día 7 y no se cobra nada.",
    primaryCtaIntent: "hero_primary",
    previewItems: [
      {
        label: "Instagram Ads",
        value: "🟢 Escalar",
        description: "Buena conversación por clic",
      },
      {
        label: "Creativo 1",
        value: "🔴 Cortar",
        description: "Mucho clic, poca conversación",
      },
      {
        label: "Google Producto X",
        value: "🟡 Ajustar",
        description: "Hay señal, pero pide atención",
      },
    ],
  },
  proof: {
    title: "Clic no es cliente",
    subtitle:
      "Sin claridad, terminas insistiendo en el anuncio equivocado. Aquí ves qué vale seguir, qué necesita ajuste y qué debe parar.",
    items: [
      {
        kind: "best",
        title: "Dónde seguir",
        body: "Cuando un anuncio trae señal real de cliente, sabes dónde vale invertir más.",
      },
      {
        kind: "waste",
        title: "Dónde parar",
        body: "Cuando trae clics pero no se convierte en conversación, queda claro que es mejor cortar antes de perder más.",
      },
      {
        kind: "action",
        title: "Dónde ajustar",
        body: "Cuando hay potencial, entiendes qué cambiar antes de aumentar la inversión.",
      },
    ],
    secondaryCtaLabel: "Ver mi primer análisis",
    secondaryCtaIntent: "proof_secondary",
  },
  howItWorks: {
    title: "Conecta. Mira. Decide.",
    steps: [
      { number: "1", title: "Conecta tus campañas" },
      { number: "2", title: "Recibe tu primer análisis" },
      { number: "3", title: "Decide con más seguridad" },
    ],
  },
  plans: {
    title: "Elige cómo seguir tus anuncios",
    subtitle: "Empieza con tus datos y mira qué hacer antes de invertir más",
    protecaoTitle: "Protección",
    protecaoDescription:
      "Para ver temprano qué necesita atención y evitar seguir invirtiendo en el lugar equivocado.",
    protecaoCtaLabel: "Empezar prueba de 7 días",
    protecaoTrialBadge: "7 días para probar",
    protecaoFinePrint:
      "Tarjeta obligatoria. Cancela antes del día 7 y no se cobra nada. Después de 7 días, el cobro es automático.",
    lucroTitle: "Lucro",
    lucroDescription:
      "Incluye todo lo de Protección, con más frecuencia, más señales y más seguridad para decidir dónde aumentar la inversión.",
    lucroCtaLabel: "Elegir Lucro",
    lucroFinePrint: "Cobro mensual. Sin período gratuito.",
  },
  scale: {
    text: "Para operaciones mayores, habla con el equipo.",
    ctaLabel: "Hablar con el equipo",
    ctaIntent: "scale_contact",
  },
};

function getLocaleCopy(locale: SiteLocale): LandingLocaleCopy {
  if (locale === "en") return enCopy;
  if (locale === "es") return esCopy;
  return ptBrCopy;
}

export function buildLandingExperience(params: {
  locale: SiteLocale | string | null | undefined;
  pricing: PricingPresentation;
}): LandingExperience {
  const locale = normalizeLocale(params.locale);
  const localeCopy = getLocaleCopy(locale);
  const protecao = params.pricing.plans.find((plan) => plan.id === "protecao");
  const lucro = params.pricing.plans.find((plan) => plan.id === "lucro");

  return {
    locale,
    navbar: localeCopy.navbar,
    hero: localeCopy.hero,
    proof: localeCopy.proof,
    howItWorks: localeCopy.howItWorks,
    plans: {
      title: localeCopy.plans.title,
      subtitle: localeCopy.plans.subtitle,
      cards: [
        {
          id: "protecao",
          title: localeCopy.plans.protecaoTitle,
          description: localeCopy.plans.protecaoDescription,
          ctaLabel: localeCopy.plans.protecaoCtaLabel,
          ctaIntent: "plan_protecao",
          priceLabel: protecao?.price,
          pricingPlanId: "protecao",
          badge: protecao?.badge,
          trialBadge: localeCopy.plans.protecaoTrialBadge,
          finePrint: localeCopy.plans.protecaoFinePrint,
          bullets: protecao?.features ?? [],
        },
        {
          id: "lucro",
          title: localeCopy.plans.lucroTitle,
          description: localeCopy.plans.lucroDescription,
          ctaLabel: localeCopy.plans.lucroCtaLabel,
          ctaIntent: "plan_lucro",
          featured: true,
          priceLabel: lucro?.price,
          pricingPlanId: "lucro",
          badge: lucro?.badge,
          trialBadge: null,
          finePrint: localeCopy.plans.lucroFinePrint,
          bullets: lucro?.features ?? [],
        },
      ],
    },
    scale: {
      text: localeCopy.scale.text,
      ctaLabel: localeCopy.scale.ctaLabel,
      ctaIntent: "scale_contact",
    },
  };
}