import type {
  DashboardOverview,
} from "@/lib/dashboard/overview";
import type { InsightItem } from "@/components/radar/types";

export type DashboardTableRow = {
  ad_id: string;
  campaign_id: string;
  tracking_link_id?: string | null;
  origin_name?: string | null;
  origin_short_id?: string | null;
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
    items: InsightItem[];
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
    "Ainda não há evidência suficiente para classificar a leitura.";

  if (hasCollecting && hasHistorical && hasUnknown) {
    summaryLabel =
      "Sinais ativos, históricos e sem vínculo claro detectados.";
  } else if (hasCollecting && hasHistorical && !hasUnknown) {
    summaryLabel =
      "Sinais ativos e históricos detectados.";
  } else if (hasCollecting && !hasHistorical && hasUnknown) {
    summaryLabel =
      "Sinais ativos e vínculos pendentes detectados.";
  } else if (!hasCollecting && hasHistorical && hasUnknown) {
    summaryLabel =
      "Histórico e vínculos pendentes detectados.";
  } else if (hasCollecting && !hasHistorical && !hasUnknown) {
    summaryLabel =
      "Coleta ativa detectada.";
  } else if (!hasCollecting && hasHistorical && !hasUnknown) {
    summaryLabel =
      "Leitura histórica, sem origem ativa vinculada.";
  } else if (!hasCollecting && !hasHistorical && hasUnknown) {
    summaryLabel =
      "Sinais sem vínculo suficiente.";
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
    attentionLabel = `${overview.headline.primary}.${impactLabel}`.trim();
  } else if (hasLosingMoney) {
    attentionLabel = `${overview.headline.primary}. ${overview.headline.secondary}`.trim();
  } else if (hasNegativeEstimatedImpact) {
    attentionLabel = `Há impacto negativo estimado no resultado.${typeof estimatedImpact === "number" ? ` R$ ${Math.abs(estimatedImpact).toFixed(2)}.` : ""}`;
  } else if (primaryStatus === "historical_only") {
    attentionLabel =
      "Revise links ativos: a leitura está histórica e sem origem ativa.";
  } else if (primaryStatus === "unknown_only") {
    attentionLabel =
      "Fortaleça vínculos: ainda faltam sinais confiáveis para decidir.";
  } else if (primaryStatus === "mixed") {
    attentionLabel = hasCollecting
      ? "Revise vínculos antes de escalar: há sinais ativos, históricos e sem vínculo claro."
      : "Revise vínculos antes de escalar: há histórico e sinais sem vínculo claro.";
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
    const adWithOrigin = ad as {
      tracking_link_id?: unknown;
      origin_name?: unknown;
      origin_short_id?: unknown;
    };

    return {
      ad_id: ad.ad_id,
      campaign_id: ad.campaign_id,
      tracking_link_id:
        typeof adWithOrigin.tracking_link_id === "string"
          ? adWithOrigin.tracking_link_id
          : null,
      origin_name:
        typeof adWithOrigin.origin_name === "string"
          ? adWithOrigin.origin_name
          : null,
      origin_short_id:
        typeof adWithOrigin.origin_short_id === "string"
          ? adWithOrigin.origin_short_id
          : null,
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

  const adById = new Map(overview.ads.map((ad) => [ad.ad_id, ad]));
  const enrichedInsights: InsightItem[] = overview.insights.map((insight) => {
    const ad = adById.get(insight.ad_id);
    const adWithOrigin = ad as {
      tracking_link_id?: unknown;
      origin_name?: unknown;
      origin_short_id?: unknown;
    } | undefined;

    const trackingLinkId =
      typeof adWithOrigin?.tracking_link_id === "string"
        ? adWithOrigin.tracking_link_id
        : null;
    const originName =
      typeof adWithOrigin?.origin_name === "string"
        ? adWithOrigin.origin_name
        : null;
    const originShortId =
      typeof adWithOrigin?.origin_short_id === "string"
        ? adWithOrigin.origin_short_id
        : null;

    return {
      ad_id: insight.ad_id,
      decision: insight.decision,
      recommendation: insight.reason || null,
      rationale: insight.reason || null,
      message: insight.reason || null,
      ad_name: originName,
      roi_30d: ad ? ad.roas : null,
      tracking_link_id: trackingLinkId,
      origin_short_id: originShortId,
      insight_type: insight.decision || null,
      severity: insight.radar_zone || null,
    } as InsightItem;
  });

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
      items: enrichedInsights,
    },
    emptyState: {
      isEmpty: overview.ads.length === 0 && totalCollectionRows === 0,
    },
  };
}
