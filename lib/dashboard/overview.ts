export type DashboardOverviewAd = {
  ad_id: string;
  campaign_id: string;
  spend: number;
  revenue: number;
  profit: number;
  roas: number;
};

export type DashboardOverviewInsight = {
  ad_id: string;
  radar_zone: string;
  decision: string;
  reason: string;
};

export type DashboardOverview = {
  summary: {
    total_spend: number;
    total_revenue: number;
    total_profit: number;
    avg_roas: number;
    total_ads: number;
  };
  zones: {
    money_leak: number;
    losing_money: number;
    keep_watching: number;
    scale_opportunity: number;
  };
  headline: {
    primary: string;
    secondary: string;
    estimated_impact: number | null;
  };
  ads: DashboardOverviewAd[];
  insights: DashboardOverviewInsight[];
};

type DashboardOverviewAdRow = {
  external_ad_id: string | null;
  campaign_id: string | null;
  spend: number | string | null;
  revenue: number | string | null;
  profit: number | string | null;
  roas: number | string | null;
};

type DashboardOverviewInsightRow = {
  external_ad_id: string | null;
  radar_zone: string | null;
  decision: string | null;
  reason: string | null;
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function emptyDashboardOverview(): DashboardOverview {
  return {
    summary: {
      total_spend: 0,
      total_revenue: 0,
      total_profit: 0,
      avg_roas: 0,
      total_ads: 0,
    },
    zones: {
      money_leak: 0,
      losing_money: 0,
      keep_watching: 0,
      scale_opportunity: 0,
    },
    headline: {
      primary: "Painel pronto para receber dados",
      secondary: "Conecte campanhas e vendas para liberar a primeira leitura.",
      estimated_impact: null,
    },
    ads: [],
    insights: [],
  };
}

export function buildDashboardOverview(params: {
  ads: DashboardOverviewAdRow[];
  insights: DashboardOverviewInsightRow[];
}): DashboardOverview {
  const normalizedAds = params.ads
    .map((ad) => ({
      ad_id: ad.external_ad_id ?? "",
      campaign_id: ad.campaign_id ?? "",
      spend: toNumber(ad.spend),
      revenue: toNumber(ad.revenue),
      profit: toNumber(ad.profit),
      roas: toNumber(ad.roas),
    }))
    .filter((ad) => ad.ad_id.length > 0);

  const normalizedInsights = params.insights
    .map((row) => ({
      ad_id: row.external_ad_id ?? "",
      radar_zone: row.radar_zone ?? "",
      decision: row.decision ?? "",
      reason: row.reason ?? "",
    }))
    .filter((row) => row.ad_id.length > 0);

  const overview = emptyDashboardOverview();

  overview.ads = normalizedAds;
  overview.insights = normalizedInsights;
  overview.summary.total_ads = normalizedAds.length;
  overview.summary.total_spend = normalizedAds.reduce((sum, ad) => sum + ad.spend, 0);
  overview.summary.total_revenue = normalizedAds.reduce((sum, ad) => sum + ad.revenue, 0);
  overview.summary.total_profit = normalizedAds.reduce((sum, ad) => sum + ad.profit, 0);
  overview.summary.avg_roas =
    overview.summary.total_spend > 0
      ? overview.summary.total_revenue / overview.summary.total_spend
      : 0;

  for (const row of normalizedInsights) {
    if (row.radar_zone === "money_leak") {
      overview.zones.money_leak += 1;
      continue;
    }

    if (row.radar_zone === "losing_money") {
      overview.zones.losing_money += 1;
      continue;
    }

    if (row.radar_zone === "keep_watching") {
      overview.zones.keep_watching += 1;
      continue;
    }

    if (row.radar_zone === "scale_opportunity") {
      overview.zones.scale_opportunity += 1;
    }
  }

  const impactedAds = new Set(
    normalizedInsights
      .filter((row) => row.radar_zone === "money_leak")
      .map((row) => row.ad_id)
  );

  const estimatedImpact = normalizedAds.reduce((sum, ad) => {
    if (!impactedAds.has(ad.ad_id) || ad.profit >= 0) {
      return sum;
    }

    return sum + ad.profit;
  }, 0);

  overview.headline.estimated_impact =
    estimatedImpact < 0 ? Number(estimatedImpact.toFixed(2)) : null;

  if (normalizedAds.length === 0) {
    return overview;
  }

  overview.headline.primary = "Base carregada para a proxima decisao";
  overview.headline.secondary = `${normalizedAds.length} anuncio(s) monitorados neste momento.`;

  if (overview.zones.money_leak > 0) {
    overview.headline.primary = `${overview.zones.money_leak} anuncio(s) pedem acao imediata`;
    overview.headline.secondary =
      overview.zones.scale_opportunity > 0
        ? `${overview.zones.scale_opportunity} anuncio(s) ainda tem potencial de escala.`
        : "Proteja caixa antes de aumentar verba.";

    return overview;
  }

  if (overview.zones.scale_opportunity > 0) {
    overview.headline.primary = `${overview.zones.scale_opportunity} anuncio(s) prontos para acelerar`;
    overview.headline.secondary =
      overview.zones.keep_watching > 0
        ? `${overview.zones.keep_watching} anuncio(s) seguem em observacao.`
        : "Escala liberada sem alertas criticos no topo da fila.";

    return overview;
  }

  if (overview.zones.losing_money > 0) {
    overview.headline.primary = `${overview.zones.losing_money} anuncio(s) abaixo da meta`;
    overview.headline.secondary =
      "Revise criativo, publico ou oferta antes de abrir nova escala.";
  }

  return overview;
}
