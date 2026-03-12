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
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    primaryCtaLabel: "Conectar integracoes",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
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
      title: "O que fazer agora",
    },
  },
} as const;
