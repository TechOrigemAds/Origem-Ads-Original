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
    loading: "Carregando radar de decisao...",
    unauth: {
      title: "Login necessario",
      subtitle: "Entre na conta para abrir o radar de decisao.",
      loginLabel: "Ir para login",
    },
    error: {
      title: "Radar indisponivel",
      retryLabel: "Tentar novamente",
    },
    header: {
      eyebrow: sharedCopy.navigation.radar,
      title: "Radar de decisao",
      tenantLabel: "tenant_id",
      backLabel: "Voltar ao dashboard",
      refreshLabel: "Atualizar",
    },
    metrics: {
      wastedLabel: "Valor em risco nos ultimos 7 dias",
      confidenceLabel: "Clareza da leitura",
      projectedRevenueLabel: "Projecao de receita",
    },
    insights: {
      title: "Leituras automaticas",
      emptyTitle: "Nenhum desperdicio claro detectado.",
      emptySubtitle: "Seus anuncios nao mostraram vazamento claro neste momento.",
      gapPrefix: "Gap",
      confidencePrefix: "Confianca",
      projectionPrefix: "Projecao",
    },
  },
} as const;
