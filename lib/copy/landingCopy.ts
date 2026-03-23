export type LandingCopy = {
  navbar: {
    links: Array<{ href: string; label: string }>;
    loginLabel: string;
    signupLabel: string;
  };
  hero: {
    eyebrow?: string;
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
    statement: string;
    statementSupport: string;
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
    title: string;
    zones: Array<{
      key: "money_leak" | "losing_money" | "keep_watching" | "scale_opportunity";
      count: number;
    }>;
    kpis: Array<{
      id: string;
      label: string;
      value: string;
      note: string;
    }>;
    alertsTitle: string;
    alerts: Array<{
      id: string;
      zone: "money_leak" | "losing_money" | "keep_watching" | "scale_opportunity";
      text: string;
    }>;
  };
  faq: {
    title: string;
    subtitle: string;
    items: Array<{
      id: string;
      question: string;
      answer: string;
    }>;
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
    statement:
      "Origem Ads é um sistema de decisão para empresários que mostra, com rapidez, quais anúncios estão trazendo clientes e quais estão desperdiçando investimento.",
    statementSupport:
      "Outros mostram números. O Origem Ads mostra o que fazer.",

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
      "Para ver cedo o que pede atenção e evitar continuar investindo no lugar errado. Ideal para até 10 anúncios ativos.",

    protecaoBullets: [
      "Crie links para cada origem",
      "Veja de onde vêm suas conversas no WhatsApp",
      "Identifique sua melhor e pior origem",
      "Descubra o que pausar, ajustar ou aumentar",
      "Acompanhe o essencial sem complicação",
    ],

    protecaoCtaLabel: "Começar 7 dias grátis",

    protecaoFinePrint:
      "Cartão necessário. Cancele antes de 7 dias e não será cobrado. Até 10 anúncios ativos ao mesmo tempo.",

    lucroTitle: "Lucro",

    lucroDescription:
      "Inclui tudo do Proteção, com mais sinais e mais segurança para decidir onde aumentar investimento. Ideal para até 30 anúncios ativos.",

    lucroBullets: [
      "Tudo do Proteção",
      "Identifique onde está perdendo dinheiro sem perceber",
      "Veja a receita esperada antes de decidir",
      "Entenda quais sinais merecem mais confiança",
      "Compare origens e criativos com mais profundidade",
      "Receba alertas no WhatsApp",
      "Tenha recomendações contínuas para crescer com mais segurança",
    ],

    lucroCtaLabel: "Ver plano Lucro",

    lucroFinePrint:
      "Sem período gratuito. Acesso completo desde o início. Até 30 anúncios ativos ao mesmo tempo.",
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
    title: "Semáforo de Anúncios",
    zones: [
      { key: "money_leak", count: 1 },
      { key: "losing_money", count: 1 },
      { key: "keep_watching", count: 1 },
      { key: "scale_opportunity", count: 2 },
    ],
    kpis: [
      { id: "investido", label: "Investido", value: "R$ 12.480", note: "Últimos 30 dias" },
      { id: "vendas", label: "Vendas encontradas", value: "84", note: "Conversas qualificadas" },
      { id: "lucro", label: "Lucro estimado", value: "R$ 8.940", note: "Após custos de mídia" },
      { id: "retorno", label: "Retorno médio", value: "3,4x", note: "ROAS médio atual" },
    ],
    alertsTitle: "Alertas do Radar",
    alerts: [
      {
        id: "alert-1",
        zone: "scale_opportunity",
        text: "WhatsApp Direto mostra bom sinal e pode receber aumento gradual.",
      },
      {
        id: "alert-2",
        zone: "losing_money",
        text: "Criativo 1 pede ajuste antes de aumentar investimento.",
      },
      {
        id: "alert-3",
        zone: "money_leak",
        text: "Campanha X pode estar gerando desperdício de verba.",
      },
    ],
  },

  faq: {
    title: "Perguntas frequentes",
    subtitle: "Respostas curtas para decidir com segurança.",
    items: [
      {
        id: "faq-1",
        question: "Eu preciso saber marketing técnico para usar?",
        answer:
          "Não. O Origem Ads foi feito para mostrar decisão prática: pausar, ajustar ou escalar.",
      },
      {
        id: "faq-2",
        question: "Quando eu vejo a primeira leitura?",
        answer:
          "Depois de conectar o básico, você já começa a ver sinais iniciais para decidir com mais clareza.",
      },
      {
        id: "faq-3",
        question: "O plano Proteção tem teste?",
        answer:
          "Sim. O Proteção mantém 7 dias para testar com seus dados. Cancele antes de 7 dias e não será cobrado.",
      },
      {
        id: "faq-4",
        question: "O plano Lucro tem período gratuito?",
        answer:
          "Não. O Lucro continua sem período gratuito, com acesso completo desde o início.",
      },
    ],
  },
};