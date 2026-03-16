import type {
  DashboardOverview,
  DashboardOverviewInsight,
} from "@/lib/dashboard/overview";
import type { DashboardConfidenceModel } from "@/lib/dashboard/confidence";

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
  decisionBanner: {
    primary: string;
    secondary: string;
    estimatedImpact: number | null;
    confidence: DashboardConfidenceModel;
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
  confidence: DashboardConfidenceModel;
  selectedZone?: string | null;
  serverWarning?: string | null;
}): DashboardViewModel {
  const { overview, confidence, selectedZone = null, serverWarning = null } = params;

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
    decisionBanner: {
      primary: overview.headline.primary,
      secondary: overview.headline.secondary,
      estimatedImpact: overview.headline.estimated_impact,
      confidence,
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
      isEmpty: overview.ads.length === 0,
    },
  };
}
