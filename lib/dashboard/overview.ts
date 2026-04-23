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

export type DashboardOverviewCollection = {
  collecting_rows_count: number;
  historical_rows_count: number;
  unknown_rows_count: number;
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
  collection: DashboardOverviewCollection;
};

type DashboardOverviewPayload = Record<string, unknown>;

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

type DashboardOverviewCollectionRow = {
  collecting_rows_count?: number | string | null;
  historical_rows_count?: number | string | null;
  unknown_rows_count?: number | string | null;
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeDashboardOverview(
  payload: unknown
): DashboardOverview | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate = payload as DashboardOverviewPayload;
  const summary = candidate.summary as DashboardOverviewPayload | undefined;
  const zones = candidate.zones as DashboardOverviewPayload | undefined;
  const headline = candidate.headline as DashboardOverviewPayload | undefined;
  const collection = candidate.collection as
    | DashboardOverviewCollectionRow
    | undefined;

  if (!summary || !zones || !headline) {
    return null;
  }

  const ads = Array.isArray(candidate.ads)
    ? candidate.ads
        .map((item) => {
          if (!item || typeof item !== "object") {
            return null;
          }

          const row = item as DashboardOverviewPayload;
          const adId = typeof row.ad_id === "string" ? row.ad_id : "";

          if (!adId) {
            return null;
          }

          return {
            ad_id: adId,
            campaign_id:
              typeof row.campaign_id === "string" ? row.campaign_id : "",
            spend: toNumber(row.spend),
            revenue: toNumber(row.revenue),
            profit: toNumber(row.profit),
            roas: toNumber(row.roas),
          };
        })
        .filter((item): item is DashboardOverviewAd => item !== null)
    : [];

  const insights = Array.isArray(candidate.insights)
    ? candidate.insights
        .map((item) => {
          if (!item || typeof item !== "object") {
            return null;
          }

          const row = item as DashboardOverviewPayload;
          const adId = typeof row.ad_id === "string" ? row.ad_id : "";

          if (!adId) {
            return null;
          }

          return {
            ad_id: adId,
            radar_zone:
              typeof row.radar_zone === "string" ? row.radar_zone : "",
            decision: typeof row.decision === "string" ? row.decision : "",
            reason: typeof row.reason === "string" ? row.reason : "",
          };
        })
        .filter((item): item is DashboardOverviewInsight => item !== null)
    : [];

  return {
    summary: {
      total_spend: toNumber(summary.total_spend),
      total_revenue: toNumber(summary.total_revenue),
      total_profit: toNumber(summary.total_profit),
      avg_roas: toNumber(summary.avg_roas),
      total_ads: toNumber(summary.total_ads ?? ads.length),
    },
    zones: {
      money_leak: toNumber(zones.money_leak),
      losing_money: toNumber(zones.losing_money),
      keep_watching: toNumber(zones.keep_watching),
      scale_opportunity: toNumber(zones.scale_opportunity),
    },
    headline: {
      primary:
        typeof headline.primary === "string"
          ? headline.primary
          : "Leitura pronta para revisar",
      secondary:
        typeof headline.secondary === "string" ? headline.secondary : "",
      estimated_impact:
        headline.estimated_impact === null ||
        headline.estimated_impact === undefined
          ? null
          : toNumber(headline.estimated_impact),
    },
    ads,
    insights,
    collection: {
      collecting_rows_count: toNumber(collection?.collecting_rows_count),
      historical_rows_count: toNumber(collection?.historical_rows_count),
      unknown_rows_count: toNumber(collection?.unknown_rows_count),
    },
  };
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
      primary: "Sua leitura está pronta para receber sinais",
      secondary: "Conecte campanhas e vendas para abrir o diagnóstico completo.",
      estimated_impact: null,
    },
    ads: [],
    insights: [],
    collection: {
      collecting_rows_count: 0,
      historical_rows_count: 0,
      unknown_rows_count: 0,
    },
  };
}

export function buildDashboardOverview(params: {
  ads: DashboardOverviewAdRow[];
  insights: DashboardOverviewInsightRow[];
  collection?: DashboardOverviewCollectionRow | null;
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
  overview.collection = {
    collecting_rows_count: toNumber(params.collection?.collecting_rows_count),
    historical_rows_count: toNumber(params.collection?.historical_rows_count),
    unknown_rows_count: toNumber(params.collection?.unknown_rows_count),
  };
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

  overview.headline.primary = "Sua conta já mostra um caminho";
  overview.headline.secondary = `${normalizedAds.length} anúncio(s) acompanhados neste momento.`;

  if (overview.zones.money_leak > 0) {
    overview.headline.primary = `${overview.zones.money_leak} anúncio(s) pedem revisão agora`;
    overview.headline.secondary =
      overview.zones.scale_opportunity > 0
        ? `${overview.zones.scale_opportunity} também mostram bom sinal.`
        : "Vale proteger seu dinheiro antes de investir mais.";

    return overview;
  }

  if (overview.zones.scale_opportunity > 0) {
    overview.headline.primary = `${overview.zones.scale_opportunity} anúncio(s) mostram bom sinal`;
    overview.headline.secondary =
      overview.zones.keep_watching > 0
        ? `${overview.zones.keep_watching} ainda merecem acompanhamento.`
        : "Aqui pode estar a melhor oportunidade da conta agora.";

    return overview;
  }

  if (overview.zones.losing_money > 0) {
    overview.headline.primary = `${overview.zones.losing_money} anúncio(s) pedem ajuste`;
    overview.headline.secondary =
      "Vale revisar mensagem, público ou oferta antes de investir mais.";
  }

  return overview;
}
