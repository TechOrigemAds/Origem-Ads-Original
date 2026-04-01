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
    signupLabel: "Ver primeira leitura",
  },
product: {
  statement: "Origem Ads não cria anúncios.",
  statementSupport:
    "Inteligência que antes era cara e complexa — agora em uma leitura simples para decidir melhor.",
  cards: [],
},
  hero: {
        titleLines: [
      "Veja quais anúncios trazem clientes",
      "e quais estão queimando dinheiro.",
    ],
    subtitle: "Crie seu primeiro link. Depois fica claro o que pausar, ajustar ou aumentar.",
    primaryCtaLabel: "Ver minha primeira leitura",
    secondaryCtaLabel: "Como funciona?",
    microcopy: "",
    previewItems: [],
  },

 
  howItWorks: {
    eyebrow: "Em poucos minutos, você já enxerga onde está ganhando e onde está perdendo dinheiro.",
    titleLines: ["Veja o que fazer em 3 passos"],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte",
        desc: "Conecte suas contas e comece sem burocracia técnica.",
      },
      {
        id: "step2",
        num: "02",
        title: "Veja",
        desc: "Veja quais anúncios trouxeram clientes e quais só consumiram investimento.",
      },
      {
        id: "step3",
        num: "03",
        title: "Decida",
        desc: "Pause o desperdício, ajuste o que precisa e escale com mais segurança.",
      },
    ],
  },

  plans: {
    title: "Escolha seu plano",
    subtitle:
      "No Proteção, você tem 7 dias grátis. Cancele antes do 7º dia e não haverá cobrança.",
    protecaoTitle: "Plano Proteção",
    protecaoDescription: "Ideal para iniciantes",
    protecaoBullets: [
      "7 dias grátis",
      "até 10 links ativos",
      "saiba o que pausar, ajustar ou escalar",
    ],
    protecaoCtaLabel: "Proteger meu negócio",
    protecaoFinePrint: "Leva menos de 2 minutos • Sem configuração técnica pesada",
    lucroTitle: "Plano Lucro",
    lucroDescription: "Recomendado para escala profissional",
    lucroBullets: [
      "até 30 links ativos",
      "encontre perdas escondidas",
      "suporte prioritário",
      "leituras mais profundas de decisão",
    ],
    lucroCtaLabel: "Escolher Lucro",
    lucroFinePrint: "",
  },

  finalCta: {
    titleLines: ["Quanto você vai perder esse mês", "sem saber o porquê?"],
    subtitle: "Pare de adivinhar. Comece a lucrar com a precisão que seu negócio merece.",
    primaryCtaLabel: "Quero parar de queimar dinheiro",
    note: "Sem fidelidade. Cancele quando quiser.",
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
    title: "Perguntas Frequentes",
    subtitle: "",
    items: [
      {
        id: "faq-1",
        question: "É seguro conectar minhas contas?",
        answer:
          "Sim. O Origem Ads trabalha com autenticação e permissões somente de leitura. O Origem Ads nunca movimenta seu dinheiro, pausa campanha ou altera qualquer configuração — só lê, analisa e recomenda.",
      },
      {
        id: "faq-2",
        question: "Preciso ter experiência com tráfego pago?",
        answer:
          "Não. O sistema traduz os dados em recomendações diretas: o que pausar, o que escalar e onde está o desperdício. Você não precisa saber interpretar métricas — o Origem Ads faz isso por você.",
      },
      {
        id: "faq-3",
        question: "Em quanto tempo vejo resultados?",
        answer:
          "A primeira análise fica disponível em minutos após a conexão. O impacto no orçamento começa a aparecer assim que você age nas recomendações — a maioria dos clientes identifica desperdício já na primeira semana.",
      },
    ],
  },
};
