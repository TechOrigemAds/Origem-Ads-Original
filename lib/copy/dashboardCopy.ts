import { sharedCopy } from "@/lib/copy/sharedCopy";

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Montando sua leitura",
    subtitle: "Buscando os sinais mais recentes para mostrar o que merece atenção agora.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Não conseguimos abrir sua leitura",
    fallbackMessage: "Os dados do dashboard não chegaram como deveriam.",
    retryLabel: "Tentar novamente",
    activationLabel: sharedCopy.actions.continueActivation,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    monitoredAdsLabel: "Anúncios monitorados",
    returnEyebrow: "Volte para revisar",
    returnTitle: "Esta leitura muda quando suas campanhas mudam",
    returnSubtitle:
      "Use o dashboard para acompanhar o que está funcionando, o que perdeu força e o que merece revisão.",
    returnItems: [
      "Veja o que merece aumentar, ajustar, parar ou observar.",
      "Compare a leitura atual com o que você mudou nas campanhas.",
      "Volte rápido, veja o que mudou e decida o próximo passo.",
    ],
  },
  handoff: {
    eyebrow: "Primeira leitura pronta",
    dismissLabel: "Continuar no dashboard",
    meaningLabel: "O que isso pode significar",
    actionLabel: "O que revisar agora",
    continuationLabel: "O que fazer depois",
    continuationBody:
      "Use esta leitura como ponto de partida e volte ao dashboard para revisar novas leituras e sinais de atenção.",
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    primaryCtaLabel: "Conectar anúncios",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
    followUpNote:
      "Assim que seus sinais começarem a chegar, volte aqui para ver o que merece atenção.",
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Veja onde agir primeiro",
      hint: "Escolha uma zona para focar o que pede atenção agora.",
    },
    kpis: {
      eyebrow: "Resumo do momento",
      title: "Vendas encontradas e lucro estimado",
    },
    table: {
      eyebrow: "Anúncios",
      title: "O que merece revisão agora",
      activeFilterPrefix: "Filtro ativo:",
    },
    insights: {
      eyebrow: "Leituras",
      title: "O que está acontecendo e o que fazer agora",
    },
  },
} as const;
