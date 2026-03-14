import { createClient } from "@/lib/supabase/server";

export type ActivationActionType = "scale_campaign" | "review_campaign";

export type ActivationContext = {
  goal: string | null;
  bestAd: {
    ad_id: string;
    campaign_id: string;
    revenue: number;
    spend: number;
    roas: number;
    profit: number;
  } | null;
  recommendation: string | null;
};

type AdMetricRow = {
  ad_id: string | null;
  campaign_id: string | null;
  revenue: number | string | null;
  spend: number | string | null;
};

function toNumber(value: number | string | null | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export async function getActivationContext(): Promise<ActivationContext> {
  const supabase = await createClient();

  const [{ data: goalData }, { data: adsData }] = await Promise.all([
    supabase.from("business_goals").select("primary_goal").maybeSingle(),
    supabase
      .from("ad_metrics_daily")
      .select("ad_id, campaign_id, revenue, spend")
      .order("revenue", { ascending: false })
      .limit(5),
  ]);

  const goal = goalData?.primary_goal ?? null;
  const ads = (adsData ?? []) as AdMetricRow[];

  if (!ads.length) {
    return {
      goal,
      bestAd: null,
      recommendation: null,
    };
  }

  const best = ads
    .map((ad) => {
      const revenue = toNumber(ad.revenue);
      const spend = toNumber(ad.spend);
      return {
        ad_id: ad.ad_id ?? "",
        campaign_id: ad.campaign_id ?? "",
        revenue,
        spend,
        roas: spend > 0 ? revenue / spend : 0,
        profit: revenue - spend,
      };
    })
    .sort((a, b) => b.profit - a.profit)[0];

  if (!best || !best.ad_id || !best.campaign_id) {
    return {
      goal,
      bestAd: null,
      recommendation: null,
    };
  }

  let recommendation = "Revise esta campanha com mais atenção.";

  if (goal === "increase_sales") {
    recommendation = "Esta campanha mostra bom sinal para crescer.";
  } else if (goal === "reduce_waste") {
    recommendation = "Revise primeiro as campanhas que podem estar desperdiçando verba.";
  }

  return {
    goal,
    bestAd: best,
    recommendation,
  };
}

