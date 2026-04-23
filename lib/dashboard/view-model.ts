import type {
  DashboardOverview,
  DashboardOverviewInsight,
} from "@/lib/dashboard/overview";

export type DashboardTableRow = {
  ad_id: string;
  campaign_id: string;
  spend: number;
  revenue: number;
  profit: number;
  returnSignal: number;
  radar_zone: string;
  decision: string;
  reason: string;
};

export type DashboardViewModel = {
  hero: {
    totalAds: number;
    serverWarning: string | null;
  };
  collectionState: {
    collectingRowsCount: number;
    historicalRowsCount: number;
    unknownRowsCount: number;
    primaryStatus:
      | "collecting"
      | "mixed"
      | "historical_only"
      | "unknown_only"
      | "no_data";
    needsAttentionNow: boolean;
    summaryLabel: string;
    attentionLabel: string;
    primaryActionLabel: string;
    primaryActionHref: string;
  };
  decisionBanner: {
    primary: string;
    secondary: string;
    estimatedImpact: number | null;
  };
  radar: {
    zones: DashboardOverview["zones"];
    selectedZone: string | null;
  };
  kpis: {
    totalSpend: number;
    totalRevenue: number;
    totalProfit: number;
    avgReturn: number;
    totalAds: number;
  };
  table: {
    rows: DashboardTableRow[];
    selectedZone: string | null;
    isFiltered: boolean;
  };
  insights: {
    items: DashboardOverviewInsight[];
  };
  emptyState: {
    isEmpty: boolean;
  };
};

export function buildDashboardViewModel(params: {
  overview: DashboardOverview;
  selectedZone?: string | null;
  serverWarning?: string | null;
}): DashboardViewModel {
  const { overview, selectedZone = null, serverWarning = null } = params;
  const collectingRowsCount = overview.collection.collecting_rows_count;
  const historicalRowsCount = overview.collection.historical_rows_count;
  const unknownRowsCount = overview.collection.unknown_rows_count;
  const totalCollectionRows =
    collectingRowsCount + historicalRowsCount + unknownRowsCount;
  const hasCollecting = collectingRowsCount > 0;
  const hasHistorical = historicalRowsCount > 0;
  const hasUnknown = unknownRowsCount > 0;
  const hasMoneyLeak = overview.zones.money_leak > 0;
  const hasLosingMoney = overview.zones.losing_money > 0;
  const estimatedImpact = overview.headline.estimated_impact;
  const hasNegativeEstimatedImpact =
    typeof estimatedImpact === "number" && estimatedImpact < 0;

  let primaryStatus: DashboardViewModel["collectionState"]["primaryStatus"] =
    "no_data";

  if (hasCollecting && !hasHistorical && !hasUnknown) {
    primaryStatus = "collecting";
  } else if (hasCollecting && (hasHistorical || hasUnknown)) {
    primaryStatus = "mixed";
  } else if (!hasCollecting && hasHistorical && !hasUnknown) {
    primaryStatus = "historical_only";
  } else if (!hasCollecting && !hasHistorical && hasUnknown) {
    primaryStatus = "unknown_only";
  } else if (hasHistorical && hasUnknown) {
    primaryStatus = "mixed";
  }

  const hasCollectionAttentionSignal =
    primaryStatus === "historical_only" ||
    primaryStatus === "unknown_only" ||
    (primaryStatus === "mixed" && (hasHistorical || hasUnknown));

  const needsAttentionNow =
    hasMoneyLeak ||
    hasLosingMoney ||
    hasNegativeEstimatedImpact ||
    hasCollectionAttentionSignal;

  let summaryLabel =
    "Você está vendo uma leitura inicial: ainda não há evidência suficiente para classificar coleta, histórico ou vínculo.";

  if (hasCollecting && hasHistorical && hasUnknown) {
    summaryLabel =
      "Você está vendo uma conta mista: há coleta ativa, sinais históricos e sinais ainda sem vínculo claro.";
  } else if (hasCollecting && hasHistorical && !hasUnknown) {
    summaryLabel =
      "Você está vendo uma conta mista: parte da leitura vem de coleta ativa e parte já é histórica.";
  } else if (hasCollecting && !hasHistorical && hasUnknown) {
    summaryLabel =
      "Você está vendo uma conta com coleta ativa e sinais que ainda não têm vínculo claro.";
  } else if (!hasCollecting && hasHistorical && hasUnknown) {
    summaryLabel =
      "Você está vendo uma leitura mista entre histórico e sinais sem vínculo claro no momento.";
  } else if (hasCollecting && !hasHistorical && !hasUnknown) {
    summaryLabel =
      "Você está vendo uma conta em coleta ativa: os sinais mais recentes já estão alimentando a leitura.";
  } else if (!hasCollecting && hasHistorical && !hasUnknown) {
    summaryLabel =
      "Você está vendo leitura predominantemente histórica, sem origem ativa vinculada no momento.";
  } else if (!hasCollecting && !hasHistorical && hasUnknown) {
    summaryLabel =
      "Você está vendo sinais sem vínculo suficiente para afirmar coleta ativa ou histórico com segurança.";
  }

  const actionByState: Record<
    DashboardViewModel["collectionState"]["primaryStatus"],
    { label: string; href: string }
  > = {
    collecting: {
      label: "Acompanhar links ativos",
      href: "/dashboard/tracking-links",
    },
    mixed: {
      label: "Revisar links ativos agora",
      href: "/dashboard/tracking-links",
    },
    historical_only: {
      label: "Revisar links ativos agora",
      href: "/dashboard/tracking-links",
    },
    unknown_only: {
      label: "Fortalecer vínculo das origens",
      href: "/dashboard/tracking-links/new",
    },
    no_data: {
      label: "Criar primeira origem",
      href: "/dashboard/tracking-links/new",
    },
  };

  let attentionLabel = "Sem urgência estrutural no momento. Acompanhe os sinais e ajuste com calma.";
  if (hasMoneyLeak) {
    const impactLabel =
      typeof estimatedImpact === "number"
        ? ` Impacto estimado atual: R$ ${Math.abs(estimatedImpact).toFixed(2)}.`
        : "";
    attentionLabel = `Exige atenção agora: ${overview.headline.primary}.${impactLabel}`.trim();
  } else if (hasLosingMoney) {
    attentionLabel = `Exige atenção agora: ${overview.headline.primary}. ${overview.headline.secondary}`.trim();
  } else if (hasNegativeEstimatedImpact) {
    attentionLabel = `Exige atenção agora: há impacto negativo estimado no resultado.${typeof estimatedImpact === "number" ? ` R$ ${Math.abs(estimatedImpact).toFixed(2)}.` : ""}`;
  } else if (primaryStatus === "historical_only") {
    attentionLabel =
      "Exige atenção agora: a leitura está histórica e sem origem ativa, o que pode distorcer a decisão operacional.";
  } else if (primaryStatus === "unknown_only") {
    attentionLabel =
      "Exige atenção agora: faltam vínculos confiáveis para transformar leitura em decisão segura.";
  } else if (primaryStatus === "mixed") {
    attentionLabel = hasCollecting
      ? "Exige atenção moderada: a conta mistura coleta ativa com leitura histórica e/ou sinais sem vínculo claro, então vale revisar vínculos antes de escalar."
      : "Exige atenção moderada: a leitura mistura histórico com sinais sem vínculo claro, então vale revisar vínculos antes de escalar.";
  } else if (primaryStatus === "no_data" || totalCollectionRows === 0) {
    attentionLabel =
      "Sem diagnóstico crítico por enquanto. O próximo passo é gerar sinais confiáveis para liberar uma leitura mais forte.";
  }

  const hasBusinessCriticalSignal =
    hasMoneyLeak || hasLosingMoney || hasNegativeEstimatedImpact;

  const primaryAction = hasBusinessCriticalSignal
    ? {
        label: "Revisar links ativos agora",
        href: "/dashboard/tracking-links",
      }
    : actionByState[primaryStatus];

  const joinedRows = overview.ads.map((ad) => {
    const insight = overview.insights.find((item) => item.ad_id === ad.ad_id);

    return {
      ad_id: ad.ad_id,
      campaign_id: ad.campaign_id,
      spend: ad.spend,
      revenue: ad.revenue,
      profit: ad.profit,
      returnSignal: ad.roas,
      radar_zone: insight?.radar_zone || "",
      decision: insight?.decision || "",
      reason: insight?.reason || "",
    };
  });

  const filteredRows = selectedZone
    ? joinedRows.filter((row) => row.radar_zone === selectedZone)
    : joinedRows;

  return {
    hero: {
      totalAds: overview.summary.total_ads,
      serverWarning,
    },
    collectionState: {
      collectingRowsCount,
      historicalRowsCount,
      unknownRowsCount,
      primaryStatus,
      needsAttentionNow,
      summaryLabel,
      attentionLabel,
      primaryActionLabel: primaryAction.label,
      primaryActionHref: primaryAction.href,
    },
    decisionBanner: {
      primary: overview.headline.primary,
      secondary: overview.headline.secondary,
      estimatedImpact: overview.headline.estimated_impact,
    },
    radar: {
      zones: overview.zones,
      selectedZone,
    },
    kpis: {
      totalSpend: overview.summary.total_spend,
      totalRevenue: overview.summary.total_revenue,
      totalProfit: overview.summary.total_profit,
      avgReturn: overview.summary.avg_roas,
      totalAds: overview.summary.total_ads,
    },
    table: {
      rows: filteredRows,
      selectedZone,
      isFiltered: Boolean(selectedZone),
    },
    insights: {
      items: overview.insights,
    },
    emptyState: {
      isEmpty: overview.ads.length === 0 && totalCollectionRows === 0,
    },
  };
}
