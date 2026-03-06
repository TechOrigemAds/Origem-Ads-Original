import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

type RadarAccountRow = {
  ad_account_id: string;
  account_name: string | null;
  platform: string | null;
  roi_30d: number | null;
  profit_30d: number | null;
  revenue_30d: number | null;
  investment_30d: number | null;
};

type ProjectionRow = {
  ad_account_id: string;
  account_name: string | null;
  platform: string | null;
  projected_revenue_30d: number | null;
  projected_profit_30d: number | null;
  projected_conversions_30d: number | null;
};

type InsightRow = {
  ad_id: string;
  ad_name: string | null;
  platform: string | null;
  decision: string | null;
  confidence: string | null;
  insight_type: string | null;
  recommendation: string | null;
  generated_at: string | null;
};

const TOP_ACCOUNTS_LIMIT = 5;
const TOP_PROJECTIONS_LIMIT = 5;
const TOP_INSIGHTS_LIMIT = 20;

function sumNumeric<T>(rows: T[], selector: (row: T) => number | null | undefined): number {
  return rows.reduce((total, row) => total + Number(selector(row) ?? 0), 0);
}

function countByKey<T>(rows: T[], selector: (row: T) => string | null | undefined): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, row) => {
    const key = selector(row)?.trim() || "unknown";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const [radarResult, projectionResult, insightResult] = await Promise.all([
    supabase
      .from("ad_profit_radar")
      .select(
        "ad_account_id, account_name, platform, roi_30d, profit_30d, revenue_30d, investment_30d"
      )
      .eq("tenant_id", tenantId)
      .order("profit_30d", { ascending: false })
      .limit(TOP_ACCOUNTS_LIMIT),
    supabase
      .from("ad_profit_projection")
      .select(
        "ad_account_id, account_name, platform, projected_revenue_30d, projected_profit_30d, projected_conversions_30d"
      )
      .eq("tenant_id", tenantId)
      .order("projected_profit_30d", { ascending: false })
      .limit(TOP_PROJECTIONS_LIMIT),
    supabase
      .from("ad_insight_feed")
      .select("ad_id, ad_name, platform, decision, confidence, insight_type, recommendation, generated_at")
      .eq("tenant_id", tenantId)
      .order("generated_at", { ascending: false })
      .limit(TOP_INSIGHTS_LIMIT),
  ]);

  if (radarResult.error) {
    return NextResponse.json({ error: radarResult.error.message }, { status: 500 });
  }

  if (projectionResult.error) {
    return NextResponse.json({ error: projectionResult.error.message }, { status: 500 });
  }

  if (insightResult.error) {
    return NextResponse.json({ error: insightResult.error.message }, { status: 500 });
  }

  const radar = (radarResult.data ?? []) as RadarAccountRow[];
  const projections = (projectionResult.data ?? []) as ProjectionRow[];
  const insights = (insightResult.data ?? []) as InsightRow[];

  const summary = {
    radar_accounts: radar.length,
    projected_accounts: projections.length,
    insight_items: insights.length,
    total_profit_30d: Number(sumNumeric(radar, (row) => row.profit_30d).toFixed(2)),
    total_projected_profit_30d: Number(
      sumNumeric(projections, (row) => row.projected_profit_30d).toFixed(2)
    ),
    by_insight_type: countByKey(insights, (row) => row.insight_type),
    by_decision: countByKey(insights, (row) => row.decision),
  };

  return NextResponse.json({
    tenant_id: tenantId,
    generated_at: new Date().toISOString(),
    summary,
    highlights: {
      top_accounts: radar,
      top_projections: projections,
      latest_insights: insights,
    },
  });
}
