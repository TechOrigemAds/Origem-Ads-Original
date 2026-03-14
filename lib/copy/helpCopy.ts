import { sharedCopy } from "@/lib/copy/sharedCopy";

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Abra a tela certa e siga sem complicar",
    subtitle:
      "Use a ajuda para voltar ao caminho principal, encontrar a página certa e entender o próximo passo com mais calma.",
  },
  sections: {
    quickLinksEyebrow: "Atalhos",
    quickLinksTitle: "Vá direto para o que precisa",
    productMapEyebrow: "O que cada tela faz",
    recommendedFlowEyebrow: "Caminho principal",
    returnLoopEyebrow: "Depois da primeira leitura",
    returnLoopTitle: "Como transformar a leitura em rotina",
  },
  recommendedFlow: {
    steps: [
      "Abra a primeira leitura para ver o que merece atenção sem cair em um setup longo.",
      "Use conexões e telas de apoio só quando precisar destravar mais contexto.",
      "Volte ao dashboard para revisar o que manter, ajustar, parar ou observar.",
      "Depois de novas vendas ou mudanças nas campanhas, abra o dashboard de novo para comparar o que mudou.",
    ],
    primaryCtaLabel: sharedCopy.actions.openDashboard,
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
  },
  returnLoop: {
    steps: [
      "Use a primeira leitura como ponto de partida, não como tela final.",
      "Quando mexer nas campanhas, volte para ver se a leitura mudou.",
      "Revise no dashboard o que merece crescer, o que pede ajuste e o que perdeu força.",
    ],
  },
} as const;
