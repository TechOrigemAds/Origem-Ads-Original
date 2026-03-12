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
  roas: number;
  radar_zone: string;
  decision: string;
  reason: string;
};

export type DashboardViewModel = {
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    totalAds: number;
    serverWarning: string | null;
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
    avgRoas: number;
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
    title: string;
    description: string;
  };
};

export function buildDashboardViewModel(params: {
  overview: DashboardOverview;
  selectedZone?: string | null;
  serverWarning?: string | null;
}): DashboardViewModel {
  const { overview, selectedZone = null, serverWarning = null } = params;

  const joinedRows = overview.ads.map((ad) => {
    const insight = overview.insights.find((item) => item.ad_id === ad.ad_id);

    return {
      ...ad,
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
      eyebrow: "Operacao de decisao",
      title: "Dashboard de estabilizacao",
      subtitle:
        "Leia o que proteger agora, o que escalar com seguranca e onde o caixa esta vazando.",
      totalAds: overview.summary.total_ads,
      serverWarning,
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
      avgRoas: overview.summary.avg_roas,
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
      isEmpty: overview.ads.length === 0,
      title: "Ainda nao ha anuncios suficientes para decidir",
      description:
        "O dashboard ficou estavel, mas ainda nao recebeu massa critica de dados em ads ou vendas para montar a fila operacional.",
    },
  };
}
