import { siteCommercialConstitution } from "@/lib/copy/siteCommercialConstitution";
import type { SiteLocale } from "@/lib/locale";
import { normalizeLocale } from "@/lib/locale";

const dominantPublicCta = siteCommercialConstitution.ctaRules.dominantPublicCta;

export const landingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#precos", label: "Planos" },
    ],
    loginLabel: "Entrar",
    signupLabel: dominantPublicCta,
  },
  hero: {
    eyebrow: "Para quem anuncia e vende pelo WhatsApp",
    titleLines: [
      "Veja quais anúncios",
      "realmente trazem clientes",
      "no WhatsApp.",
    ],
    subtitle:
      "Em poucos minutos, entenda onde investir mais, onde parar e o que ajustar primeiro.",
    primaryCtaLabel: dominantPublicCta,
    supportingNote: "Primeiro sinal em poucos minutos. Sem depender de relatório técnico.",
  },
  product: {
    eyebrow: "O problema não é falta de dado",
    titleLines: ["Clique não é cliente.", "Conversa não é lucro."],
    subtitle:
      "O que importa é saber quais anúncios realmente trazem cliente e quais só parecem bons no relatório.",
    cards: [
      {
        id: "clientes",
        title: "Volume não é resposta",
        description: "Uma campanha pode chamar atenção e ainda assim não trazer cliente.",
      },
      {
        id: "desperdicio",
        title: "Meta Ads não mostra tudo sozinha",
        description: "Clique, conversa e venda não contam a mesma história.",
      },
      {
        id: "revisao",
        title: "Decidir bem começa pelo sinal certo",
        description: "Você precisa ver onde parar, ajustar, aumentar ou só observar.",
      },
    ],
  },
  valueProof: {
    eyebrow: "Demonstração de valor",
    title: "Um sinal útil muda a decisão.",
    subtitle:
      "Nem sempre o anúncio que mais aparece é o que mais ajuda a vender.",
    leadingCard: {
      eyebrow: "Parece boa",
      title: "Chama atenção, mas quase não vira conversa.",
      body: "Quando o anúncio puxa clique, mas não aproxima o cliente, o dinheiro começa a escapar sem parecer óbvio.",
      metricLabel: "Sinal visível",
      metricValue: "Muitos cliques",
      footnote: "Aparenta volume. Não entrega resposta.",
    },
    supportingCard: {
      eyebrow: "Vale mais atenção",
      title: "Recebe menos clique, mas traz conversa qualificada.",
      body: "Às vezes o anúncio menos chamativo é o que mais aproxima venda de verdade.",
      metricLabel: "Sinal útil",
      metricValue: "Mais conversa certa",
      footnote: "Menos vaidade. Mais direção.",
    },
    decisions: {
      eyebrow: "O que fazer agora",
      title: "O sistema mostra a próxima ação sem enrolar.",
      items: [
        { label: "Parar", description: "quando o anúncio só consome verba" },
        { label: "Ajustar", description: "quando existe sinal, mas ainda falta resposta" },
        { label: "Aumentar", description: "quando o anúncio realmente traz cliente" },
        { label: "Observar", description: "quando vale acompanhar antes de mexer" },
      ],
    },
  },
  howItWorks: {
    eyebrow: "Como funciona",
    titleLines: ["Conecte. Veja.", "Decida."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte suas campanhas",
        desc: "Conecte o básico para abrir um primeiro diagnóstico útil.",
      },
      {
        id: "step2",
        num: "02",
        title: "Receba o primeiro sinal",
        desc: "Veja o que está ajudando e o que pede revisão.",
      },
      {
        id: "step3",
        num: "03",
        title: "Veja onde agir primeiro",
        desc: "Entenda o que parar, ajustar, aumentar ou só acompanhar.",
      },
    ],
  },
  finalCta: {
    titleLines: ["Veja quais anúncios realmente", "trazem clientes no WhatsApp."],
    subtitle:
      "Comece pelo diagnóstico guiado e entenda onde investir mais, onde parar e o que ajustar primeiro.",
    primaryCtaLabel: dominantPublicCta,
    note: "Primeiro sinal antes de colocar mais dinheiro em risco.",
  },
  mockup: {
    eyebrow: "Seu primeiro sinal está pronto",
    title: "Encontramos um padrão nas suas campanhas.",
    insight:
      "O anúncio “Promo Maio - Criativo 1” chama muita atenção, mas quase não gera conversa.",
    highLabel: "Cliques",
    lowLabel: "Conversas",
    interpretation: "Isso pode indicar curiosidade sem intenção de compra.",
    question: "Então qual anúncio realmente traz clientes?",
    lockedItems: [
      "qual anúncio realmente gera conversa",
      "onde pode haver desperdício",
      "o que merece mais investimento",
    ],
    ctaLabel: dominantPublicCta,
    footerNote: "Comece pelo diagnóstico guiado para ver essa comparação completa.",
  },
} as const;

const enLandingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "How it works" },
      { href: "#precos", label: "Plans" },
    ],
    loginLabel: "Sign in",
    signupLabel: "Start guided diagnosis",
  },
  hero: {
    eyebrow: "For people who advertise and sell on WhatsApp",
    titleLines: [
      "See which ads",
      "actually bring customers",
      "on WhatsApp.",
    ],
    subtitle:
      "In a few minutes, understand where to invest more, where to stop, and what to adjust first.",
    primaryCtaLabel: "Start guided diagnosis",
    supportingNote: "A first signal in minutes. No technical report required.",
  },
  product: {
    eyebrow: "The problem is not a lack of data",
    titleLines: ["A click is not a customer.", "A chat is not profit."],
    subtitle:
      "What matters is knowing which ads actually bring customers and which only look good in the report.",
    cards: [
      {
        id: "clientes",
        title: "Volume is not the answer",
        description: "A campaign can attract attention and still fail to bring customers.",
      },
      {
        id: "desperdicio",
        title: "Meta Ads does not show the whole picture alone",
        description: "Clicks, chats, and sales do not tell the same story.",
      },
      {
        id: "revisao",
        title: "Good decisions start with the right signal",
        description: "You need to see where to stop, adjust, increase, or simply watch.",
      },
    ],
  },
  valueProof: {
    eyebrow: "Value proof",
    title: "A useful signal changes the decision.",
    subtitle:
      "The ad that gets the most attention is not always the one that helps you sell.",
    leadingCard: {
      eyebrow: "Looks good",
      title: "It gets attention, but barely turns into conversation.",
      body: "When an ad pulls clicks but does not move the customer closer, money starts to leak without looking obvious.",
      metricLabel: "Visible signal",
      metricValue: "Many clicks",
      footnote: "Looks busy. Does not bring an answer.",
    },
    supportingCard: {
      eyebrow: "Worth more attention",
      title: "It gets fewer clicks, but brings qualified conversation.",
      body: "Sometimes the less flashy ad is the one that moves real sales closer.",
      metricLabel: "Useful signal",
      metricValue: "More right conversations",
      footnote: "Less vanity. More direction.",
    },
    decisions: {
      eyebrow: "What to do now",
      title: "The system shows the next move without drag.",
      items: [
        { label: "Stop", description: "when the ad only burns budget" },
        { label: "Adjust", description: "when there is a signal but the response is still weak" },
        { label: "Increase", description: "when the ad really brings customers" },
        { label: "Watch", description: "when it is worth monitoring before changing anything" },
      ],
    },
  },
  howItWorks: {
    eyebrow: "How it works",
    titleLines: ["Connect. See.", "Decide."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Connect your campaigns",
        desc: "Connect the basics to open a useful first diagnosis.",
      },
      {
        id: "step2",
        num: "02",
        title: "Get the first signal",
        desc: "See what is helping and what deserves review.",
      },
      {
        id: "step3",
        num: "03",
        title: "See where to act first",
        desc: "Understand what to stop, adjust, increase, or simply watch.",
      },
    ],
  },
  finalCta: {
    titleLines: ["See which ads really", "bring customers on WhatsApp."],
    subtitle:
      "Start guided diagnosis and understand where to invest more, where to stop, and what to adjust first.",
    primaryCtaLabel: "Start guided diagnosis",
    note: "See the first signal before putting more money at risk.",
  },
  mockup: {
    eyebrow: "Your first signal is ready",
    title: "We found a pattern in your campaigns.",
    insight:
      'The ad "Promo Maio - Criativo 1" gets a lot of attention, but almost no conversation.',
    highLabel: "Clicks",
    lowLabel: "Conversations",
    interpretation: "This may suggest curiosity without buying intent.",
    question: "So which ad actually brings customers?",
    lockedItems: [
      "which ad really generates conversation",
      "where there may be waste",
      "what deserves more investment",
    ],
    ctaLabel: "Start guided diagnosis",
    footerNote: "Start guided diagnosis to see this full comparison.",
  },
} as const;

const esLandingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Cómo funciona" },
      { href: "#precos", label: "Planes" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Empezar diagnóstico guiado",
  },
  hero: {
    eyebrow: "Para quien anuncia y vende por WhatsApp",
    titleLines: [
      "Ve qué anuncios",
      "realmente traen clientes",
      "por WhatsApp.",
    ],
    subtitle:
      "En pocos minutos, entiende dónde invertir más, dónde parar y qué ajustar primero.",
    primaryCtaLabel: "Empezar diagnóstico guiado",
    supportingNote: "Primera señal en pocos minutos. Sin depender de reportes técnicos.",
  },
  product: {
    eyebrow: "El problema no es falta de datos",
    titleLines: ["Clic no es cliente.", "Conversación no es lucro."],
    subtitle:
      "Lo que importa es saber qué anuncios realmente traen clientes y cuáles solo parecen buenos en el reporte.",
    cards: [
      {
        id: "clientes",
        title: "Volumen no es respuesta",
        description: "Una campaña puede llamar atención y aun así no traer clientes.",
      },
      {
        id: "desperdicio",
        title: "Meta Ads no muestra todo por sí sola",
        description: "Clic, conversación y venta no cuentan la misma historia.",
      },
      {
        id: "revisao",
        title: "Decidir bien empieza por la señal correcta",
        description: "Necesitas ver dónde parar, ajustar, aumentar o solo observar.",
      },
    ],
  },
  valueProof: {
    eyebrow: "Demostración de valor",
    title: "Una señal útil cambia la decisión.",
    subtitle:
      "No siempre el anuncio que más aparece es el que más ayuda a vender.",
    leadingCard: {
      eyebrow: "Parece bueno",
      title: "Llama atención, pero casi no se convierte en conversación.",
      body: "Cuando el anuncio trae clics, pero no acerca al cliente, el dinero empieza a escapar sin parecer obvio.",
      metricLabel: "Señal visible",
      metricValue: "Muchos clics",
      footnote: "Parece volumen. No entrega respuesta.",
    },
    supportingCard: {
      eyebrow: "Merece más atención",
      title: "Recibe menos clics, pero trae conversación calificada.",
      body: "A veces el anuncio menos llamativo es el que más acerca la venta real.",
      metricLabel: "Señal útil",
      metricValue: "Más conversación correcta",
      footnote: "Menos vanidad. Más dirección.",
    },
    decisions: {
      eyebrow: "Qué hacer ahora",
      title: "El sistema muestra la próxima acción sin rodeos.",
      items: [
        { label: "Parar", description: "cuando el anuncio solo consume presupuesto" },
        { label: "Ajustar", description: "cuando hay señal, pero todavía falta respuesta" },
        { label: "Aumentar", description: "cuando el anuncio realmente trae clientes" },
        { label: "Observar", description: "cuando conviene mirar antes de mover" },
      ],
    },
  },
  howItWorks: {
    eyebrow: "Cómo funciona",
    titleLines: ["Conecta. Mira.", "Decide."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecta tus campañas",
        desc: "Conecta lo básico para abrir un primer diagnóstico útil.",
      },
      {
        id: "step2",
        num: "02",
        title: "Recibe la primera señal",
        desc: "Ve qué está ayudando y qué pide revisión.",
      },
      {
        id: "step3",
        num: "03",
        title: "Ve dónde actuar primero",
        desc: "Entiende qué parar, ajustar, aumentar o solo acompañar.",
      },
    ],
  },
  finalCta: {
    titleLines: ["Ve qué anuncios realmente", "traen clientes por WhatsApp."],
    subtitle:
      "Empieza por el diagnóstico guiado y entiende dónde invertir más, dónde parar y qué ajustar primero.",
    primaryCtaLabel: "Empezar diagnóstico guiado",
    note: "Primera señal antes de poner más dinero en riesgo.",
  },
  mockup: {
    eyebrow: "Tu primera señal está lista",
    title: "Encontramos un patrón en tus campañas.",
    insight:
      'El anuncio "Promo Maio - Criativo 1" llama mucha atención, pero casi no genera conversación.',
    highLabel: "Clics",
    lowLabel: "Conversaciones",
    interpretation: "Esto puede indicar curiosidad sin intención de compra.",
    question: "Entonces, ¿qué anuncio realmente trae clientes?",
    lockedItems: [
      "qué anuncio realmente genera conversación",
      "dónde puede haber desperdicio",
      "qué merece más inversión",
    ],
    ctaLabel: "Empezar diagnóstico guiado",
    footerNote: "Empieza por el diagnóstico guiado para ver esta comparación completa.",
  },
} as const;

export type LandingCopy = typeof landingCopy;

const landingCopyByLocale: Record<SiteLocale, LandingCopy> = {
  "pt-BR": landingCopy,
  en: enLandingCopy,
  es: esLandingCopy,
};

export function getLandingCopy(locale: SiteLocale | string | null | undefined): LandingCopy {
  return landingCopyByLocale[normalizeLocale(locale)];
}
