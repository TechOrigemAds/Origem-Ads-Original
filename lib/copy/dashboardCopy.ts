import { sharedCopy } from "@/lib/copy/sharedCopy";

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Montando sua leitura",
    subtitle: "Buscando os sinais mais recentes para mostrar o que fazer agora.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Nao conseguimos montar sua leitura",
    fallbackMessage: "Os dados do dashboard nao chegaram.",
    retryLabel: "Tentar novamente",
    activationLabel: sharedCopy.actions.continueActivation,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    monitoredAdsLabel: "Anuncios monitorados",
    returnEyebrow: "Acompanhe o que muda",
    returnTitle: "Esta leitura e o ponto de partida do seu acompanhamento",
    returnSubtitle:
      "Volte ao dashboard para revisar novas leituras quando seus sinais, vendas e anuncios mudarem.",
    returnItems: [
      "Revise o que merece aumentar, ajustar, parar ou observar.",
      "Compare a leitura atual com o que voce mudou nas campanhas.",
      "Use o dashboard como uma rotina curta para acompanhar o que mudou.",
    ],
  },
  handoff: {
    eyebrow: "Primeira leitura pronta",
    dismissLabel: "Continuar no dashboard",
    meaningLabel: "O que isso significa",
    actionLabel: "O que fazer agora",
    continuationLabel: "O que acontece depois",
    continuationBody:
      "Use esta leitura como ponto de partida e volte ao dashboard para revisar novas leituras e sinais de ajuste.",
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    primaryCtaLabel: "Conectar integracoes",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
    followUpNote:
      "Assim que seus sinais comecarem a chegar, volte aqui para revisar as proximas leituras.",
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Veja onde agir primeiro",
      hint: "Escolha uma zona para focar os anuncios.",
    },
    kpis: {
      eyebrow: "Resumo do momento",
      title: "Vendas encontradas e lucro estimado",
    },
    table: {
      eyebrow: "Anuncios",
      title: "O que merece sua atencao agora",
      activeFilterPrefix: "Filtro ativo:",
    },
    insights: {
      eyebrow: "Leituras",
      title: "O que fazer agora e o que acompanhar",
    },
  },
} as const;
