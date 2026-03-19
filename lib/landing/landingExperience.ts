import type { PricingPresentation } from "@/lib/copy/pricingCopy";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";
import type { LandingExperience } from "@/lib/landing/types";

type LandingLocaleCopy = Omit<
  LandingExperience,
  "locale" | "plans"
> & {
  plans: {
    title: string;
    subtitle: string;
    protecaoTitle: string;
    protecaoDescription: string;
    protecaoCtaLabel: string;
    lucroTitle: string;
    lucroDescription: string;
    lucroCtaLabel: string;
  };
};

const ptBrCopy: LandingLocaleCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#planos", label: "Planos" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Comecar agora",
  },
  hero: {
    eyebrow: "Para quem anuncia online e quer parar de desperdicar dinheiro",
    title: "Veja de onde seus clientes vem. Corte o desperdicio.",
    subtitle:
      "O Origem Ads mostra qual origem merece mais investimento, qual pede ajuste e onde parar de insistir.",
    primaryCtaLabel: "Comecar agora",
    microcopy: "Primeiros sinais em poucos minutos.",
    primaryCtaIntent: "hero_primary",
    previewItems: [
      {
        label: "Origem com mais clientes",
        value: "Instagram Ads",
        description: "Mais conversas qualificadas",
      },
      {
        label: "Origem com mais desperdicio",
        value: "Criativo 1",
        description: "Muito clique, pouca conversa",
      },
      {
        label: "Acao sugerida",
        value: "Ajustar Criativo 1",
        description: "Antes de insistir mais",
      },
    ],
  },
  proof: {
    title: "Veja onde seu dinheiro pede atencao",
    subtitle:
      "Entenda qual origem esta funcionando, qual precisa de ajuste e onde o desperdicio comeca.",
    items: [
      {
        kind: "best",
        title: "Origem com mais clientes",
        body: "Instagram Ads trouxe mais conversas qualificadas.",
      },
      {
        kind: "waste",
        title: "Origem com mais desperdicio",
        body: "Criativo 1 chamou clique, mas quase nao virou conversa.",
      },
      {
        kind: "action",
        title: "Acao sugerida",
        body: "Ajuste Criativo 1 antes de colocar mais dinheiro.",
      },
    ],
    secondaryCtaLabel: "Ver leitura completa",
    secondaryCtaIntent: "proof_secondary",
  },
  howItWorks: {
    title: "Conecte. Veja. Decida.",
    steps: [
      { number: "1", title: "Conecte suas campanhas" },
      { number: "2", title: "Veja de onde seus clientes estao vindo" },
      { number: "3", title: "Decida onde insistir, ajustar ou parar" },
    ],
  },
  plans: {
    title: "Escolha o plano certo para parar desperdicio e investir melhor.",
    subtitle:
      "Comece no plano pago que combina com o momento da sua operacao.",
    protecaoTitle: "Protecao",
    protecaoDescription:
      "Para quem quer parar de desperdicar dinheiro antes que o problema cresca.",
    protecaoCtaLabel: "Escolher Protecao",
    lucroTitle: "Lucro",
    lucroDescription:
      "Para quem quer decidir melhor onde investir e crescer com mais clareza.",
    lucroCtaLabel: "Escolher Lucro",
  },
  scale: {
    text: "Para operacoes maiores, fale com a equipe.",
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
    signupLabel: "Start now",
  },
  hero: {
    eyebrow: "For teams that advertise and sell online",
    title: "See where your customers come from. Cut waste.",
    subtitle:
      "Origem Ads shows which source deserves more investment, which needs adjustment, and where to stop insisting.",
    primaryCtaLabel: "Start now",
    microcopy: "First signals in minutes.",
    primaryCtaIntent: "hero_primary",
    previewItems: [
      {
        label: "Source with more customers",
        value: "Instagram Ads",
        description: "More qualified chats",
      },
      {
        label: "Source with more waste",
        value: "Creative 1",
        description: "Many clicks, few chats",
      },
      {
        label: "Suggested action",
        value: "Adjust Creative 1",
        description: "Before pushing harder",
      },
    ],
  },
  proof: {
    title: "See where your money needs attention",
    subtitle:
      "Understand which source is working, which needs adjustment, and where waste begins.",
    items: [
      {
        kind: "best",
        title: "Source with more customers",
        body: "Instagram Ads brought more qualified chats.",
      },
      {
        kind: "waste",
        title: "Source with more waste",
        body: "Creative 1 attracted clicks but barely turned into chats.",
      },
      {
        kind: "action",
        title: "Suggested action",
        body: "Adjust Creative 1 before putting in more money.",
      },
    ],
    secondaryCtaLabel: "See full reading",
    secondaryCtaIntent: "proof_secondary",
  },
  howItWorks: {
    title: "Connect. See. Decide.",
    steps: [
      { number: "1", title: "Connect your campaigns" },
      { number: "2", title: "See where your customers are coming from" },
      { number: "3", title: "Decide where to keep going, adjust, or stop" },
    ],
  },
  plans: {
    title: "Choose the right plan to stop waste and invest better.",
    subtitle: "Start with the paid plan that matches your operation.",
    protecaoTitle: "Protection",
    protecaoDescription:
      "For teams that want to stop wasting money before the problem grows.",
    protecaoCtaLabel: "Choose Protection",
    lucroTitle: "Profit",
    lucroDescription:
      "For teams that want to decide better where to invest and grow with more clarity.",
    lucroCtaLabel: "Choose Profit",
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
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#planos", label: "Planes" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Empezar ahora",
  },
  hero: {
    eyebrow: "Para quien anuncia online y quiere dejar de desperdiciar dinero",
    title: "Ve de donde vienen tus clientes. Corta el desperdicio.",
    subtitle:
      "Origem Ads muestra que origen merece mas inversion, cual pide ajuste y donde dejar de insistir.",
    primaryCtaLabel: "Empezar ahora",
    microcopy: "Primeras senales en minutos.",
    primaryCtaIntent: "hero_primary",
    previewItems: [
      {
        label: "Origen con mas clientes",
        value: "Instagram Ads",
        description: "Mas conversaciones calificadas",
      },
      {
        label: "Origen con mas desperdicio",
        value: "Creativo 1",
        description: "Mucho clic, poca conversacion",
      },
      {
        label: "Accion sugerida",
        value: "Ajustar Creativo 1",
        description: "Antes de insistir mas",
      },
    ],
  },
  proof: {
    title: "Ve donde tu dinero pide atencion",
    subtitle:
      "Entiende que origen esta funcionando, cual necesita ajuste y donde empieza el desperdicio.",
    items: [
      {
        kind: "best",
        title: "Origen con mas clientes",
        body: "Instagram Ads trajo mas conversaciones calificadas.",
      },
      {
        kind: "waste",
        title: "Origen con mas desperdicio",
        body: "Creativo 1 atrajo clic, pero casi no se volvio conversacion.",
      },
      {
        kind: "action",
        title: "Accion sugerida",
        body: "Ajusta Creativo 1 antes de poner mas dinero.",
      },
    ],
    secondaryCtaLabel: "Ver lectura completa",
    secondaryCtaIntent: "proof_secondary",
  },
  howItWorks: {
    title: "Conecta. Mira. Decide.",
    steps: [
      { number: "1", title: "Conecta tus campanas" },
      { number: "2", title: "Ve de donde estan viniendo tus clientes" },
      { number: "3", title: "Decide donde insistir, ajustar o parar" },
    ],
  },
  plans: {
    title: "Elige el plan correcto para frenar desperdicio e invertir mejor.",
    subtitle: "Empieza con el plan pago que encaja con tu operacion.",
    protecaoTitle: "Proteccion",
    protecaoDescription:
      "Para quien quiere dejar de desperdiciar dinero antes de que el problema crezca.",
    protecaoCtaLabel: "Elegir Proteccion",
    lucroTitle: "Lucro",
    lucroDescription:
      "Para quien quiere decidir mejor donde invertir y crecer con mas claridad.",
    lucroCtaLabel: "Elegir Lucro",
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
          trialBadge: null,
          finePrint: null,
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
          finePrint: null,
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