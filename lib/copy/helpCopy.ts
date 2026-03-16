import { sharedCopy } from "@/lib/copy/sharedCopy";

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Precisa destravar alguma coisa?",
    subtitle: "Encontre ajuda objetiva para conexão, leitura e cobrança.",
  },
  sections: {
    quickLinksEyebrow: "Suporte",
    quickLinksTitle: "Escolha o que precisa destravar",
    productMapEyebrow: "Ajuda por assunto",
    recommendedFlowEyebrow: "Quando pedir ajuda",
    returnLoopEyebrow: "Depois da ajuda",
    returnLoopTitle: "Como seguir sem perder a leitura",
  },
  supportGroups: [
    {
      title: "Conexão",
      description: "Use estes atalhos quando a leitura estiver sem contexto ou faltar conta conectada.",
    },
    {
      title: "Leitura",
      description: "Use estes atalhos quando você precisar abrir o primeiro sinal ou voltar ao que merece atenção.",
    },
    {
      title: "Cobrança",
      description: "Use este atalho quando quiser comparar o que muda entre Grátis, Proteção e Lucro.",
    },
  ],
  recommendedFlow: {
    steps: [
      "Se faltar conexão, revise primeiro as contas que alimentam sua leitura.",
      "Se o primeiro sinal já existir, abra a preview e veja o que ele indica.",
      "Se a conta já estiver rodando, volte ao dashboard para decidir o que manter, ajustar, parar ou observar.",
      "Se a dúvida for de plano, compare o que muda entre Grátis, Proteção e Lucro.",
    ],
    primaryCtaLabel: sharedCopy.actions.openDashboard,
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
  },
  returnLoop: {
    steps: [
      "Use a primeira leitura como ponto de partida.",
      "Quando mexer nas campanhas, volte para comparar o que mudou.",
      "No dashboard, revise o que parece funcionar, onde pode haver desperdício e o que fazer agora.",
    ],
  },
  supportCard: {
    eyebrow: "Se ainda travar",
    title: "Abra a tela que resolve o ponto certo",
    body: "Conexões, leitura e planos continuam aqui para destravar o próximo passo sem voltar para um menu técnico.",
    primaryCtaLabel: "Abrir dashboard",
    secondaryCtaLabel: "Continuar ativação",
  },
} as const;
