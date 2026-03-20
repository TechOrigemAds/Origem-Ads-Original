export type LandingCopy = {
  navbar: {
    links: Array<{ href: string; label: string }>;
    loginLabel: string;
    signupLabel: string;
  };
  hero: {
    eyebrow: string;
    titleLines: string[];
    subtitle: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
    microcopy: string;
    previewItems: Array<{
      label: string;
      value: string;
      description: string;
    }>;
  };
  product: {
    eyebrow: string;
    titleLines: string[];
    subtitle: string;
    cards: Array<{
      id: string;
      title: string;
      description: string;
    }>;
  };
  howItWorks: {
    eyebrow: string;
    titleLines: string[];
    steps: Array<{
      id: string;
      num: string;
      title: string;
      desc: string;
    }>;
  };
  plans: {
    title: string;
    subtitle: string;
    protecaoTitle: string;
    protecaoDescription: string;
    protecaoBullets: string[];
    protecaoCtaLabel: string;
    protecaoFinePrint: string;
    lucroTitle: string;
    lucroDescription: string;
    lucroBullets: string[];
    lucroCtaLabel: string;
    lucroFinePrint: string;
  };
  finalCta: {
    titleLines: string[];
    subtitle: string;
    primaryCtaLabel: string;
    note: string;
  };
  mockup?: {
    eyebrow: string;
    title: string;
    insight: string;
    highLabel: string;
    lowLabel: string;
    interpretation: string;
    question: string;
    lockedItems: string[];
    ctaLabel: string;
  };
};

export const landingCopy: LandingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "Como funciona" },
      { href: "#planos", label: "Preços" },
    ],
    loginLabel: "Entrar",
    signupLabel: "Ver minha primeira análise",
  },

  hero: {
    eyebrow: "Para pequenos anunciantes que querem parar de investir no escuro",

    titleLines: [
      "Descubra quais anúncios trazem clientes",
      "e quais só queimam seu dinheiro.",
    ],

    subtitle:
      "Veja o que pausar, ajustar ou escalar com base em sinais reais, sem planilha e sem leitura técnica confusa.",

    primaryCtaLabel: "Ver minha primeira análise",
    secondaryCtaLabel: "Como funciona",

    microcopy:
      "Clareza para decidir com mais segurança. Sem planilha e sem leitura técnica confusa.",

    previewItems: [
      {
        label: "Escalar",
        value: "WhatsApp direto",
        description: "Origem com sinal real de cliente",
      },
      {
        label: "Ajustar",
        value: "Criativo 1",
        description: "Pede atenção antes de investir mais",
      },
      {
        label: "Pausar",
        value: "Campanha X",
        description: "Investimento sem retorno claro",
      },
    ],
  },

  product: {
    eyebrow: "Você não precisa analisar tudo",

    titleLines: [
      "Precisa saber",
      "o que fazer agora.",
    ],

    subtitle:
      "O Origem Ads transforma sinais das campanhas em direção clara para mostrar onde continuar, ajustar ou parar.",

    cards: [
      {
        id: "clientes",
        title: "Onde continuar",
        description:
          "Veja onde já existe sinal real de cliente e onde faz sentido investir mais.",
      },
      {
        id: "desperdicio",
        title: "Onde ajustar",
        description:
          "Entenda o que pede correção antes de colocar mais dinheiro.",
      },
      {
        id: "revisao",
        title: "Onde parar",
        description:
          "Descubra o que está consumindo investimento sem retorno claro.",
      },
    ],
  },

  howItWorks: {
    eyebrow: "Como funciona",

    titleLines: [
      "Conecte suas campanhas.",
      "Receba a direção.",
    ],

    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte campanhas e fontes",
        desc: "Organize os sinais das suas campanhas para começar a rastrear de onde vêm seus clientes.",
      },
      {
        id: "step2",
        num: "02",
        title: "O sistema cruza os sinais",
        desc: "O Origem Ads junta clique, conversa e venda para separar movimento de resultado real.",
      },
      {
        id: "step3",
        num: "03",
        title: "Receba o semáforo",
        desc: "Veja com clareza o que pausar, ajustar ou escalar sem depender de leitura técnica confusa.",
      },
    ],
  },

  plans: {
    title: "Comece entendendo. Continue com segurança.",

    subtitle:
      "Escolha o plano pela profundidade de decisão que você precisa.",

    protecaoTitle: "Proteção",
    protecaoDescription:
      "Para ver cedo o que merece atenção e o que já está desperdiçando investimento.",
    protecaoBullets: [
      "Primeiro sinal das campanhas",
      "Melhor e pior origem identificadas",
      "O que pausar, ajustar ou escalar",
      "Acompanhamento contínuo do essencial",
    ],
    protecaoCtaLabel: "Começar 7 dias grátis",
    protecaoFinePrint:
      "Cartão necessário. Cancele antes de 7 dias e não será cobrado.",

    lucroTitle: "Lucro",
    lucroDescription:
      "Para acompanhar com mais profundidade o que realmente traz cliente e onde existe desperdício.",
    lucroBullets: [
      "Tudo do Proteção",
      "Mais sinais para decidir com segurança",
      "Leitura mais profunda por origem",
      "Acompanhamento contínuo do que mais impacta resultado",
    ],
    lucroCtaLabel: "Ver plano Lucro",
    lucroFinePrint:
      "Sem período gratuito. Acesso completo desde o início.",
  },

  finalCta: {
    titleLines: [
      "Pare de investir",
      "no escuro.",
    ],

    subtitle:
      "Veja sua primeira análise, entenda o que pede atenção e decida com mais segurança.",

    primaryCtaLabel: "Ver minha primeira análise",

    note: "No Proteção, você testa por 7 dias com seus dados. Cartão necessário.",
  },

  mockup: {
    eyebrow: "Sistema de decisão para pequenos anunciantes",
    title: "Radar com semáforo de anúncios",
    insight:
      "O Origem Ads mostra rapidamente o que está trazendo clientes e o que está desperdiçando investimento.",
    highLabel: "Escalar",
    lowLabel: "Pausar",
    interpretation:
      "Quando o sinal aparece com clareza, a decisão deixa de ser achismo: continuar, ajustar ou parar.",
    question: "O que merece mais investimento hoje?",
    lockedItems: [
      "Origem com sinal real de cliente",
      "Criativo pedindo ajuste",
      "Campanha com desperdício claro",
    ],
    ctaLabel: "Ver minha primeira análise",
  },
};