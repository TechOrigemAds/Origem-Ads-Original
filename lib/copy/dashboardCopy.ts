import { sharedCopy } from "@/lib/copy/sharedCopy";

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Montando sua leitura",
    subtitle:
      "Buscando os sinais mais recentes para mostrar o que merece atenção agora.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Não conseguimos abrir sua leitura",
    fallbackMessage: "Os dados do dashboard não chegaram como deveriam.",
    sessionRequired: "Faça login para abrir o dashboard.",
    invalidResponse: "Resposta inválida do dashboard.",
    loadFailed: "Erro ao carregar dados do dashboard.",
    serverContextMessage:
      "Não foi possível carregar o contexto inicial do dashboard no servidor.",
    retryLabel: "Tentar novamente",
    activationLabel: sharedCopy.actions.continueActivation,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    eyebrow: "Leitura completa",
    title: "O que merece atenção agora",
    subtitle:
      "Veja onde investir mais, onde parar e o que ajustar para ter mais clareza com suas campanhas.",
    monitoredAdsLabel: "Anúncios acompanhados",
    summaryEyebrow: "Leitura rápida",
    summaryTitle: "Comece por estas três respostas",
    summaryCards: [
      {
        title: "O que parece funcionar",
        body: "Veja onde suas campanhas mostram o sinal mais forte agora.",
      },
      {
        title: "Onde pode haver desperdício",
        body: "Descubra o que merece revisão antes de investir mais.",
      },
      {
        title: "O que fazer agora",
        body: "Receba uma direção clara sem depender de linguagem técnica.",
      },
    ],
  },
  banner: {
    eyebrow: "Leitura principal",
    fallbackPrimary: "Sua conta já mostra um caminho",
    impactLabel: "Dinheiro em risco",
    impactDescription:
      "Este valor mostra quanto pode estar sendo perdido neste grupo.",
  },
  handoff: {
    eyebrow: "Sua primeira leitura",
    dismissLabel: "Fechar",
    meaningLabel: "O que vimos",
    actionLabel: "O que fazer agora",
    continuationLabel: "Próximo passo",
    continuationBody:
      "Use esta leitura como ponto de partida e volte aqui para acompanhar o que mudou.",
    confidenceLabels: {
      high: "Confiança alta",
      medium: "Confiança moderada",
      low: "Confiança inicial",
      fallback: "Confiança inicial",
    },
  },
  activation: {
    eyebrow: "Ação sugerida agora",
    goalLabels: {
      increaseSales: "Meta atual: crescer com mais clareza",
      reduceWaste: "Meta atual: cortar desperdício",
      fallback: "Meta atual: ganhar clareza",
    },
    confidenceLabels: {
      high: "Confiança alta",
      medium: "Confiança moderada",
      low: "Confiança inicial",
    },
    fields: {
      ad: "Anúncio",
      campaign: "Campanha",
      revenue: "Vendas encontradas",
      profit: "Lucro estimado",
    },
    actions: {
      primaryScale: "Marcar para crescer",
      secondaryReview: "Marcar para revisar",
      primaryReview: "Marcar para revisar",
      secondaryScale: "Marcar para crescer",
    },
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    title: "Sua leitura ainda precisa de mais sinais",
    description:
      "Assim que suas campanhas começarem a trazer dados suficientes, mostramos o que merece atenção.",
    primaryCtaLabel: "Conectar anúncios",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
    followUpNote:
      "Enquanto isso, conecte o básico e volte aqui para abrir a leitura completa.",
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Comece pelo que pede atenção",
      hint: "Escolha um grupo para focar a próxima decisão.",
      clearFilterLabel: "Limpar filtro",
    },
    kpis: {
      eyebrow: "Resumo do momento",
      title: "Antes dos detalhes",
      labels: {
        spend: "Investido",
        revenue: "Vendas encontradas",
        profit: "Lucro estimado",
        avgReturn: "Retorno médio",
        totalAds: "Anúncios",
      },
    },
    table: {
      eyebrow: "Lista principal",
      title: "O que cada anúncio pede agora",
      activeFilterPrefix: "Filtro ativo:",
      emptyLabel: "Nenhum anúncio encontrado para este filtro.",
      headers: {
        ad: "Anúncio",
        campaign: "Campanha",
        spend: "Investido",
        revenue: "Vendas",
        profit: "Lucro",
        result: "Retorno",
        action: "Fazer agora",
        reason: "Motivo",
      },
    },
    insights: {
      eyebrow: "Leituras",
      title: "O que está acontecendo",
      emptyLabel: "Nenhuma leitura disponível agora.",
    },
  },
  radarZoneLabels: {
    money_leak: "Pode haver desperdício",
    losing_money: "Pede ajuste",
    keep_watching: "Vale acompanhar",
    scale_opportunity: "Mostra bom sinal",
  },
  decisionLabels: {
    PAUSE: sharedCopy.decisions.stop,
    ADJUST: sharedCopy.decisions.adjust,
    SCALE: sharedCopy.decisions.scale,
    OBSERVE: sharedCopy.decisions.watch,
  },
} as const;
