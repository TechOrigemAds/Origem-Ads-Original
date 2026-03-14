import { sharedCopy } from "@/lib/copy/sharedCopy";

export const integrationsCopy = {
  ads: {
    loading: "Carregando integracoes Meta Ads...",
    unauth: {
      title: "Integracoes Meta Ads",
      subtitle: "Faca login para conectar as contas do lojista e seguir com a ativacao.",
      loginLabel: "Ir para login",
      backLabel: "Voltar ao dashboard",
    },
    header: {
      eyebrow: sharedCopy.navigation.integrations,
      title: "Conecte e revise suas contas Meta Ads",
      backLabel: sharedCopy.actions.back,
      refreshLabel: "Atualizar integracoes",
    },
    empty: {
      title: "Nenhuma conta Meta conectada",
      subtitle:
        "Conecte sua conta para listar contas de anuncio e liberar a sincronizacao das campanhas.",
      primaryCtaLabel: "Conectar Meta Ads",
      secondaryCtaLabel: sharedCopy.actions.openHelp,
    },
    connected: {
      title: "Contas conectadas",
      syncLabel: "Sincronizar campanhas",
      reconnectLabel: "Reconectar Meta Ads",
    },
  },
  radar: {
    loading: "Carregando suas leituras...",
    unauth: {
      title: "Login necessario",
      subtitle: "Entre na conta para abrir suas leituras de agora.",
      loginLabel: "Ir para login",
    },
    error: {
      title: "Nao foi possivel abrir suas leituras",
      retryLabel: "Tentar novamente",
    },
    header: {
      eyebrow: sharedCopy.navigation.radar,
      title: "O que merece sua atencao agora",
      subtitle: "Use esta pagina para revisar sinais que pedem ajuste sem entrar em detalhe demais.",
      backLabel: "Voltar ao dashboard",
      refreshLabel: "Atualizar",
    },
    metrics: {
      wastedLabel: "Em risco",
      confidenceLabel: "Clareza da leitura",
      projectedRevenueLabel: "Potencial de retorno",
    },
    insights: {
      title: "Decisoes de hoje",
      emptyTitle: "Nada urgente por agora.",
      emptySubtitle: "Volte depois de novas vendas ou mudancas nas campanhas para comparar o que mudou.",
      impactPrefix: "Em risco",
      confidencePrefix: "Clareza",
      footerHint: "Use o dashboard para comparar esta leitura com o restante da conta.",
    },
  },
} as const;
