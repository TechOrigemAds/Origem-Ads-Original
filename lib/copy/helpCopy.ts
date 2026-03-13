import { sharedCopy } from "@/lib/copy/sharedCopy";

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Use a primeira leitura como ponto de partida",
    subtitle:
      "Abra a tela certa, retome a jornada principal e volte ao dashboard para acompanhar o que mudou nos seus anuncios.",
  },
  sections: {
    quickLinksEyebrow: "Atalhos",
    quickLinksTitle: "Va direto para o que precisa",
    productMapEyebrow: "O que cada tela faz",
    recommendedFlowEyebrow: "Fluxo principal",
    returnLoopEyebrow: "Acompanhamento",
    returnLoopTitle: "Como transformar a primeira leitura em rotina",
  },
  recommendedFlow: {
    steps: [
      "Comece pelo onboarding para chegar mais cedo a uma primeira leitura util.",
      "Use integracoes e ativacao como apoio quando precisar destravar mais contexto.",
      "Abra o dashboard para decidir o que fazer agora.",
      "Volte ao dashboard depois de novas vendas, ajustes ou mudancas nos anuncios.",
    ],
    primaryCtaLabel: sharedCopy.actions.openDashboard,
    secondaryCtaLabel: sharedCopy.actions.openOnboarding,
  },
  returnLoop: {
    steps: [
      "Use a primeira leitura como referencia do que voce viu hoje.",
      "Depois de mexer nas campanhas, volte para comparar o que mudou.",
      "Consulte o dashboard de novo para revisar sinais de aumentar, ajustar, parar ou observar.",
    ],
  },
} as const;
