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
    links: [{ href: "#planos", label: "Planos" }],
    loginLabel: "Entrar",
    signupLabel: "Ver análise",
  },

  hero: {
    titleLines: [
      "Veja quais anúncios trazem clientes",
      "e quais queimam dinheiro.",
    ],
    subtitle:
      "Em segundos, veja o que pausar, ajustar ou escalar no WhatsApp.",
    primaryCtaLabel: "Ver minha análise",
    secondaryCtaLabel: "",
    microcopy: "",
    previewItems: [],
  },

  product: {
    statement: "",
    statementSupport: "",
    cards: [],
  },

  howItWorks: {
    eyebrow: "",
    titleLines: ["Conecte. Veja. Decida."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte suas campanhas",
        desc: "Meta, Google e links organizados em um só lugar.",
      },
      {
        id: "step2",
        num: "02",
        title: "O sistema cruza os sinais",
        desc: "Clique, conversa e venda viram leitura prática.",
      },
      {
        id: "step3",
        num: "03",
        title: "Receba a direção",
        desc: "Veja o que pausar, ajustar ou escalar.",
      },
    ],
  },

  plans: {
    title: "Escolha a profundidade da decisão.",
    subtitle: "",
    protecaoTitle: "Proteção",
    protecaoDescription:
      "Para parar desperdício cedo e enxergar o essencial.",
    protecaoBullets: [
      "Até 10 anúncios ativos",
      "Leitura clara do que pede atenção",
      "Decisão simples: pausar, ajustar ou aumentar",
    ],
    protecaoCtaLabel: "Começar 7 dias grátis",
    protecaoFinePrint:
      "Cartão necessário. Cancele antes de 7 dias e não será cobrado.",
    lucroTitle: "Lucro",
    lucroDescription:
      "Para decidir com mais contexto e crescer com mais segurança.",
    lucroBullets: [
      "Até 30 anúncios ativos",
      "Tudo do Proteção",
      "Mais sinais para aumentar com segurança",
    ],
    lucroCtaLabel: "Ver plano Lucro",
    lucroFinePrint: "Acesso completo desde o início.",
  },

  finalCta: {
    titleLines: ["Pare de investir no escuro."],
    subtitle: "",
    primaryCtaLabel: "Ver minha análise",
    note: "",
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
        text: "WhatsApp Direto pode receber aumento gradual.",
      },
      {
        id: "alert-2",
        zone: "losing_money",
        text: "Criativo 1 pede ajuste antes de aumentar investimento.",
      },
      {
        id: "alert-3",
        zone: "money_leak",
        text: "Campanha X pode estar desperdiçando verba.",
      },
    ],
  },

  faq: {
    title: "",
    subtitle: "",
    items: [],
  },
};
