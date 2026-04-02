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
      "Crie um link para o anúncio, campanha ou canal que você quer acompanhar.",
      "Use esse link no ponto certo para o produto começar a ganhar contexto real.",
      "Abra a leitura para ver o que merece atenção sem cair em um fluxo técnico.",
      "Volte ao painel para revisar o que manter, ajustar, parar ou observar.",
    ],
    primaryCtaLabel: sharedCopy.actions.createLink,
    secondaryCtaLabel: sharedCopy.actions.openLinks,
  },
  returnLoop: {
    steps: [
      "Use a leitura como ponto de partida, não como tela final.",
      "Quando mexer nas campanhas, volte para ver se a leitura mudou.",
      "Revise no painel o que merece crescer, o que pede ajuste e o que perdeu força.",
    ],
  },
} as const;