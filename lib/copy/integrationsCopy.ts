import { sharedCopy } from "@/lib/copy/sharedCopy";

export const integrationsCopy = {
  ads: {
    loading: "Carregando conexões Meta Ads...",
    unauth: {
      title: "Conexões Meta Ads",
      subtitle:
        "Faça login para revisar suas conexões Meta e usar isso como apoio à leitura.",
      loginLabel: "Ir para login",
      backLabel: "Voltar ao painel",
    },
    header: {
      eyebrow: sharedCopy.navigation.integrations,
      title: "Revise suas conexões Meta Ads",
      backLabel: sharedCopy.actions.back,
      refreshLabel: "Atualizar conexões",
    },
    empty: {
      title: "Nenhuma conta Meta conectada",
      subtitle:
        "As conexões entram como apoio para enriquecer a leitura. O começo do produto continua sendo criar links e colocar eles em circulação.",
      primaryCtaLabel: "Conectar Meta Ads",
      secondaryCtaLabel: sharedCopy.actions.openHelp,
    },
    connected: {
      title: "Contas conectadas",
      syncLabel: "Atualizar campanhas",
      reconnectLabel: "Reconectar Meta Ads",
    },
  },
  radar: {
    loading: "Carregando sua leitura...",
    unauth: {
      title: "Login necessário",
      subtitle: "Entre na conta para abrir sua leitura de agora.",
      loginLabel: "Ir para login",
    },
    error: {
      title: "Não foi possível abrir sua leitura",
      retryLabel: "Tentar novamente",
    },
    header: {
      eyebrow: sharedCopy.navigation.reading,
      title: "O que merece sua atenção agora",
      subtitle:
        "Use esta página para revisar sinais, entender o que mudou e decidir o próximo passo sem entrar em detalhe demais.",
      backLabel: "Voltar ao painel",
      refreshLabel: "Atualizar leitura",
    },
    metrics: {
      wastedLabel: "Em risco",
      confidenceLabel: "Clareza da leitura",
      projectedRevenueLabel: "Potencial de retorno",
    },
    insights: {
      title: "Leituras de agora",
      emptyTitle: "Nada urgente por agora.",
      emptySubtitle:
        "Volte depois de novas vendas ou mudanças nas campanhas para comparar o que mudou.",
      impactPrefix: "Em risco",
      confidencePrefix: "Clareza",
      footerHint:
        "Use o painel para comparar esta leitura com o restante da conta.",
    },
  },
} as const;