import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

const LIMIT = 100;

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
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

  const { data: ads, error: adsError } = await supabase
    .from("ad_profit_radar_v2")
    .select("external_ad_id,campaign_id,spend,revenue_attributed as revenue,profit_7d as profit,roas")
    .eq("tenant_id", tenantId)
    .order("spend", { ascending: false })
    .limit(LIMIT);

  if (adsError) {
    return NextResponse.json({ error: adsError.message }, { status: 500 });
  }

  const { data: insights, error: insightsError } = await supabase
    .from("money_leak_detector_v2")
    .select("external_ad_id,radar_zone,decision,reason,confidence_score")
    .eq("tenant_id", tenantId);

  if (insightsError) {
    return NextResponse.json({ error: insightsError.message }, { status: 500 });
  }

  const adsRows = ads ?? [];
  const insightRows = insights ?? [];

  const total_spend = adsRows.reduce((sum, ad) => sum + Number(ad.spend || 0), 0);
  const total_revenue = adsRows.reduce((sum, ad) => sum + Number(ad.revenue || 0), 0);
  const total_profit = adsRows.reduce((sum, ad) => sum + Number(ad.profit || 0), 0);
  const avg_roas = adsRows.length > 0 ? total_revenue / (total_spend || 1) : 0;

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
    primary = `${zones.money_leak} anúncio${zones.money_leak > 1 ? "s" : ""} estão queimando dinheiro`;
    estimated_impact = insightRows
      .filter((row) => row.radar_zone === "money_leak")
      .reduce((sum, row) => {
        const ad = adsRows.find((a) => a.external_ad_id === row.external_ad_id);
        return sum + (ad && Number(ad.profit) < 0 ? Number(ad.profit) : 0);
      }, 0);
  }

  if (zones.scale_opportunity > 0) {
    secondary = `${zones.scale_opportunity} anúncio${zones.scale_opportunity > 1 ? "s" : ""} podem escalar`;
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
    ads: adsRows.map((ad) => ({
      ad_id: ad.external_ad_id,
      campaign_id: ad.campaign_id,
      spend: Number(ad.spend || 0),
      revenue: Number(ad.revenue || 0),
      profit: Number(ad.profit || 0),
      roas: Number(ad.roas || 0),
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
  });
}
