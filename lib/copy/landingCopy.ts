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

  hero: {
    eyebrow: "Controle total de conversão",
    titleLines: [
      "Veja quais anúncios trazem clientes",
      "e quais estão queimando dinheiro.",
    ],
    subtitle:
      "Entenda o que pausar, ajustar ou escalar com base nas conversas e vendas que seus anúncios geram em tempo real.",
    primaryCtaLabel: "Ver minha primeira leitura",
    secondaryCtaLabel: "Como funciona?",
    microcopy: "",
    previewItems: [],
  },

  product: {
    statement: "Origem Ads não cria anúncios.",
    statementSupport:
      "Ele mostra quais anúncios já trazem clientes e quais estão queimando dinheiro.",
    cards: [],
  },

  howItWorks: {
    eyebrow: "Três passos simples para tirar a venda dos seus olhos e dominar seu investimento.",
    titleLines: ["Comece a ver a verdade hoje"],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Conecte",
        desc: "Integre suas contas de anúncios e CRM em segundos sem configurações complexas.",
      },
      {
        id: "step2",
        num: "02",
        title: "Veja",
        desc: "Nosso motor de decisão processa as conversas e identifica quais anúncios realmente geram valor.",
      },
      {
        id: "step3",
        num: "03",
        title: "Decida",
        desc: "Tome ações imediatas: escale o que funciona e pare de perder dinheiro agora.",
      },
    ],
  },

  plans: {
    title: "Planos que se pagam sozinhos",
    subtitle: "Recupere seu investimento apenas pausando o anúncio errado no primeiro dia.",
    protecaoTitle: "Proteção",
    protecaoDescription: "Para quem quer parar de queimar dinheiro hoje.",
    protecaoBullets: [
      "Até 10 campanhas",
      "Alertas de desperdício",
      "Decisão simples",
    ],
    protecaoCtaLabel: "Começar Proteção",
    protecaoFinePrint: "",
    lucroTitle: "Lucro",
    lucroDescription: "Para operações que buscam escala agressiva e automação.",
    lucroBullets: [
      "Campanhas ilimitadas",
      "Alertas via WhatsApp e CRM",
      "Motor de decisão completo IA",
      "Suporte VIP Prioritário",
    ],
    lucroCtaLabel: "Escalar agora",
    lucroFinePrint: "2 meses grátis no plano anual",
  },

  finalCta: {
    titleLines: ["Quanto você vai perder esse mês sem", "saber o porquê?"],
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
          "Sim. O Origem Ads trabalha com autenticação e permissões controladas para leitura operacional, sem expor seu negócio em uma interface improvisada.",
      },
      {
        id: "faq-2",
        question: "Preciso de um CRM complexo?",
        answer:
          "Não. A proposta da landing é justamente reduzir fricção. Você conecta o mínimo necessário para o sistema começar a identificar desperdício, ajuste e oportunidade.",
      },
      {
        id: "faq-3",
        question: "Em quanto tempo vejo resultados?",
        answer:
          "A primeira leitura aparece rápido. O ganho real vem quando você usa as recomendações para pausar o que sangra verba e escalar o que já demonstra retorno.",
      },
    ],
  },
};
