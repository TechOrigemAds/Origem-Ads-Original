import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { fetchServingRadarRows } from "@/lib/radar-serving";

export const runtime = "nodejs";

const LIMIT = 100;

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const requestedTenantId =
    request.headers.get("x-tenant-id")?.trim() || request.nextUrl.searchParams.get("tenant_id")?.trim() || "";

  if (!requestedTenantId) {
    return NextResponse.json({ error: "tenant_id is required (query param or x-tenant-id header)." }, { status: 400 });
  }

  if (!isValidUuid(requestedTenantId)) {
    return NextResponse.json({ error: "tenant_id must be a valid UUID." }, { status: 400 });
  }

  if (auth.context.tenantId !== requestedTenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { supabase, tenantId } = auth.context;
  const radar = await fetchServingRadarRows({
    supabase,
    tenantId,
    limit: LIMIT,
  });

  if (radar.error) {
    return NextResponse.json({ error: radar.error }, { status: 500 });
  }

  const insightRows = radar.rows.map((row) => ({
    external_ad_id: row.adId,
    radar_zone: row.radarZone,
    decision: row.decision.toUpperCase(),
    reason: row.reason,
    confidence_score: row.source === "attribution_results" ? 0.6 : 1,
  }));

  const total_spend = radar.rows.reduce((sum, row) => sum + toNumber(row.spend), 0);
  const total_revenue = radar.rows.reduce((sum, row) => sum + toNumber(row.revenue), 0);
  const total_profit = radar.rows.reduce((sum, row) => sum + toNumber(row.profit), 0);
  const avg_roas = radar.rows.length > 0 ? total_revenue / (total_spend || 1) : 0;

  const zones = {
    money_leak: 0,
    losing_money: 0,
    keep_watching: 0,
    scale_opportunity: 0,
  };

  for (const row of insightRows) {
    if (row.radar_zone && row.radar_zone in zones) {
      zones[row.radar_zone as keyof typeof zones] += 1;
    }
  }

  let primary = "";
  let secondary = "";
  let estimated_impact: number | null = null;

  if (zones.money_leak > 0) {
    primary = `${zones.money_leak} anuncio${zones.money_leak > 1 ? "s" : ""} estao queimando dinheiro`;
    estimated_impact = insightRows
      .filter((row) => row.radar_zone === "money_leak")
      .reduce((sum, row) => {
        const ad = radar.rows.find((current) => current.adId === row.external_ad_id);
        return sum + (ad && toNumber(ad.profit) < 0 ? toNumber(ad.profit) : 0);
      }, 0);
  }

  if (zones.scale_opportunity > 0) {
    secondary = `${zones.scale_opportunity} anuncio${zones.scale_opportunity > 1 ? "s" : ""} podem escalar`;
  }

  if (estimated_impact === 0) {
    estimated_impact = null;
  }

  return NextResponse.json({
    summary: {
      total_spend,
      total_revenue,
      total_profit,
      avg_roas,
    },
    ads: radar.rows.map((ad) => ({
      ad_id: ad.adId,
      campaign_id: ad.campaignId,
      spend: toNumber(ad.spend),
      revenue: toNumber(ad.revenue),
      profit: toNumber(ad.profit),
      roas: toNumber(ad.roas),
    })),
    insights: insightRows.map((row) => ({
      ad_id: row.external_ad_id,
      radar_zone: row.radar_zone,
      decision: row.decision,
      reason: row.reason,
      confidence_score: Number((row as { confidence_score?: number }).confidence_score ?? 0),
    })),
    zones,
    headline: {
      primary,
      secondary,
      estimated_impact,
    },
    serving: {
      mode: radar.mode,
      warning: radar.warning,
    },
  });
}
