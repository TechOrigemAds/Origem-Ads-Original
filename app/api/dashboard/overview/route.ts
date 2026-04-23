import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { buildDashboardOverview } from "@/lib/dashboard/overview";
import { fetchServingRadarRows } from "@/lib/radar-serving";

export const runtime = "nodejs";

type CollectionState = "collecting_now" | "historical_no_active_link" | "unknown";

function collectionPriority(state: CollectionState): number {
  if (state === "collecting_now") {
    return 0;
  }

  if (state === "historical_no_active_link") {
    return 1;
  }

  return 2;
}

function enrichInsightReason(params: {
  reason: string;
  collectionState: CollectionState;
}): string {
  if (params.collectionState !== "historical_no_active_link") {
    return params.reason;
  }

  return `Histórico (sem origem ativa agora): ${params.reason}`;
}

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

  const orderedRows = radar.rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const priorityDiff =
        collectionPriority(a.row.collectionState) -
        collectionPriority(b.row.collectionState);

      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return a.index - b.index;
    })
    .map((entry) => entry.row);

  const ads = orderedRows.map((row) => ({
    external_ad_id: row.adId,
    campaign_id: row.campaignId,
    spend: row.spend,
    revenue: row.revenue,
    profit: row.profit,
    roas: row.roas,
  }));

  const insights = orderedRows.map((row) => ({
    external_ad_id: row.adId,
    radar_zone: row.radarZone,
    decision: row.decision.toUpperCase(),
    reason: enrichInsightReason({
      reason: row.reason,
      collectionState: row.collectionState,
    }),
  }));

  const collection = {
    collecting_rows_count: radar.rows.filter(
      (row) => row.collectionState === "collecting_now"
    ).length,
    historical_rows_count: radar.rows.filter(
      (row) => row.collectionState === "historical_no_active_link"
    ).length,
    unknown_rows_count: radar.rows.filter(
      (row) => row.collectionState === "unknown"
    ).length,
  };

  return NextResponse.json({
    ...buildDashboardOverview({ ads, insights }),
    serving: {
      mode: radar.mode,
      warning: radar.warning,
    },
    collection,
  });
}
