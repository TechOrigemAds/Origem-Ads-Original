import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { buildDashboardOverview } from "@/lib/dashboard/overview";

export const runtime = "nodejs";

type QueryError = {
  code?: string | null;
  message?: string | null;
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

function isMissingDashboardSource(error: QueryError | null | undefined): boolean {
  if (!error) {
    return false;
  }

  if (error.code === "PGRST205") {
    return true;
  }

  const message = error.message ?? "";
  return (
    message.includes("ad_profit_radar_v2") ||
    message.includes("money_leak_detector_v2")
  );
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const [adsResult, insightsResult] = await Promise.all([
    supabase
      .from("ad_profit_radar_v2")
      .select(
        "external_ad_id, campaign_id, spend, revenue_attributed, profit_7d, roas"
      )
      .eq("tenant_id", tenantId)
      .order("spend", { ascending: false })
      .limit(100),
    supabase
      .from("money_leak_detector_v2")
      .select("external_ad_id, radar_zone, decision, reason")
      .eq("tenant_id", tenantId),
  ]);

  const adsSourceMissing = isMissingDashboardSource(adsResult.error);
  const insightsSourceMissing = isMissingDashboardSource(insightsResult.error);

  if (adsResult.error && !adsSourceMissing) {
    return NextResponse.json({ error: adsResult.error.message }, { status: 500 });
  }

  if (insightsResult.error && !insightsSourceMissing) {
    return NextResponse.json({ error: insightsResult.error.message }, { status: 500 });
  }

  const ads = (((adsSourceMissing ? [] : adsResult.data) ?? []) as Array<Record<string, unknown>>).map((row) => ({
    external_ad_id:
      typeof row.external_ad_id === "string" ? row.external_ad_id : null,
    campaign_id: typeof row.campaign_id === "string" ? row.campaign_id : null,
    spend: row.spend ?? null,
    revenue: row.revenue_attributed ?? null,
    profit: row.profit_7d ?? null,
    roas: row.roas ?? null,
  })) as DashboardOverviewAdRow[];

  const insights = ((((insightsSourceMissing ? [] : insightsResult.data) ?? []) as Array<Record<string, unknown>>).map(
    (row) => ({
      external_ad_id:
        typeof row.external_ad_id === "string" ? row.external_ad_id : null,
      radar_zone: typeof row.radar_zone === "string" ? row.radar_zone : null,
      decision: typeof row.decision === "string" ? row.decision : null,
      reason: typeof row.reason === "string" ? row.reason : null,
    })
  )) as DashboardOverviewInsightRow[];

  return NextResponse.json(buildDashboardOverview({ ads, insights }));
}
