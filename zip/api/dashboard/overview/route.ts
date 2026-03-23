import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { buildDashboardOverview } from "@/lib/dashboard/overview";
import { fetchServingRadarRows } from "@/lib/radar-serving";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const radar = await fetchServingRadarRows({
    supabase,
    tenantId,
    limit: 100,
  });

  if (radar.error) {
    return NextResponse.json({ error: radar.error }, { status: 500 });
  }

  const ads = radar.rows.map((row) => ({
    external_ad_id: row.adId,
    campaign_id: row.campaignId,
    spend: row.spend,
    revenue: row.revenue,
    profit: row.profit,
    roas: row.roas,
  }));

  const insights = radar.rows.map((row) => ({
    external_ad_id: row.adId,
    radar_zone: row.radarZone,
    decision: row.decision.toUpperCase(),
    reason: row.reason,
  }));

  return NextResponse.json({
    ...buildDashboardOverview({ ads, insights }),
    serving: {
      mode: radar.mode,
      warning: radar.warning,
    },
  });
}
