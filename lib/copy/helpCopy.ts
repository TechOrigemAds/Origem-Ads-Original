import { sharedCopy } from "@/lib/copy/sharedCopy";

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Precisa destravar alguma coisa?",
    subtitle: "Encontre ajuda para conexão, leitura e cobrança.",
  },
  sections: {
    quickLinksEyebrow: "Atalhos",
    quickLinksTitle: "Abra a ajuda certa",
    productMapEyebrow: "Se você travar",
    recommendedFlowEyebrow: "Primeiros passos",
    returnLoopEyebrow: "Depois da primeira leitura",
    returnLoopTitle: "Como seguir com clareza",
  },
  recommendedFlow: {
    steps: [
      "Se ainda falta conexão, comece conectando suas campanhas.",
      "Se a primeira leitura já abriu, use o preview para entender o primeiro sinal.",
      "Depois, use o dashboard para acompanhar o que manter, ajustar, parar ou observar.",
      "Se ficar em dúvida sobre planos, compare o que muda entre Grátis, Proteção e Lucro.",
    ],
    primaryCtaLabel: sharedCopy.actions.openDashboard,
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
  },
  returnLoop: {
    steps: [
      "Use a primeira leitura como ponto de partida.",
      "Quando mexer nas campanhas, volte para ver se a leitura mudou.",
      "No dashboard, revise o que merece crescer, o que pede ajuste e o que perdeu força.",
    ],
  },
} as const;
