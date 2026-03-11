
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const runtime = "nodejs";

const LIMIT = 100;

export async function GET(request: NextRequest) {
  // Multi-tenant: get tenant_id from session or header
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (key) => cookieStore.get(key)?.value } }
  );

  const tenantId = request.headers.get("x-tenant-id")?.trim() || request.nextUrl.searchParams.get("tenant_id")?.trim();
  if (!tenantId) {
    return NextResponse.json({ error: "tenant_id is required (query param or x-tenant-id header)." }, { status: 400 });
  }

  // Query ad_profit_radar_v2 (top 100 by spend)
  const { data: ads, error: adsError } = await supabase
    .from("ad_profit_radar_v2")
    .select("external_ad_id,campaign_id,spend,revenue_attributed as revenue,profit_7d as profit,roas")
    .eq("tenant_id", tenantId)
    .order("spend", { ascending: false })
    .limit(LIMIT);

  if (adsError) {
    return NextResponse.json({ error: adsError.message }, { status: 500 });
  }

  // Query money_leak_detector_v2
  const { data: insights, error: insightsError } = await supabase
    .from("money_leak_detector_v2")
    .select("external_ad_id,radar_zone,decision,reason")
    .eq("tenant_id", tenantId);

  if (insightsError) {
    return NextResponse.json({ error: insightsError.message }, { status: 500 });
  }

  // Summary block
  const total_spend = ads.reduce((sum, ad) => sum + Number(ad.spend || 0), 0);
  const total_revenue = ads.reduce((sum, ad) => sum + Number(ad.revenue || 0), 0);
  const total_profit = ads.reduce((sum, ad) => sum + Number(ad.profit || 0), 0);
  const avg_roas = ads.length > 0 ? total_revenue / (total_spend || 1) : 0;

  // Zones block
  const zones = {
    money_leak: 0,
    losing_money: 0,
    keep_watching: 0,
    scale_opportunity: 0,
  };
  for (const row of insights) {
    if (row.radar_zone && zones.hasOwnProperty(row.radar_zone)) {
      zones[row.radar_zone]++;
    }
  }

  // Headline block
  let primary = "";
  let secondary = "";
  let estimated_impact: number | null = null;
  if (zones.money_leak > 0) {
    primary = `${zones.money_leak} anúncio${zones.money_leak > 1 ? 's' : ''} estão queimando dinheiro`;
    // Somar profit negativo dos money_leak
    estimated_impact = insights
      .filter((row) => row.radar_zone === "money_leak")
      .reduce((sum, row) => {
        const ad = ads.find((a) => a.external_ad_id === row.external_ad_id);
        return sum + (ad && Number(ad.profit) < 0 ? Number(ad.profit) : 0);
      }, 0);
  }
  if (zones.scale_opportunity > 0) {
    secondary = `${zones.scale_opportunity} anúncio${zones.scale_opportunity > 1 ? 's' : ''} podem escalar`;
  }
  if (estimated_impact === 0) estimated_impact = null;

  return NextResponse.json({
    summary: {
      total_spend,
      total_revenue,
      total_profit,
      avg_roas,
    },
    ads: ads.map((ad) => ({
      ad_id: ad.external_ad_id,
      campaign_id: ad.campaign_id,
      spend: ad.spend,
      revenue: ad.revenue,
      profit: ad.profit,
      roas: ad.roas,
    })),
    insights: insights.map((row) => ({
      ad_id: row.external_ad_id,
      radar_zone: row.radar_zone,
      decision: row.decision,
      reason: row.reason,
    })),
    zones,
    headline: {
      primary,
      secondary,
      estimated_impact,
    },
  });
}

async function fetchRadarPayload(params: {
  supabase: SupabaseClient;
  tenantId: string;
}): Promise<{ data: RadarResponse | null; error: string | null }> {
  const { supabase, tenantId } = params;

  const [
    radarResult,
    projectionResult,
    insightsResult,
    confidenceResult,
    delayedProjectionResult,
    modelPredictionResult,
  ] = await Promise.all([
    supabase
      .from("ad_profit_radar")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("profit_30d", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("ad_profit_projection")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("projected_profit_30d", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("ad_insight_feed")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("generated_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("confidence_scores")
      .select("tenantid,externaladid,confidence_score")
      .eq("tenantid", tenantId),
    supabase
      .from("delayed_revenue_projection")
      .select("tenantid,externaladid,predicted_revenue_7d")
      .eq("tenantid", tenantId),
    supabase
      .from("model_predictions")
      .select("entity_id,prediction,confidence,recorded_at")
      .eq("tenant_id", tenantId)
      .eq("entity_type", "conversation")
      .order("prediction", { ascending: false })
      .limit(LIMIT),
  ]);

  if (radarResult.error) {
    return { data: null, error: radarResult.error.message };
  }

  if (projectionResult.error) {
    return { data: null, error: projectionResult.error.message };
  }

  if (insightsResult.error) {
    return { data: null, error: insightsResult.error.message };
  }

  if (confidenceResult.error) {
    return { data: null, error: confidenceResult.error.message };
  }

  if (delayedProjectionResult.error) {
    return { data: null, error: delayedProjectionResult.error.message };
  }

  if (
    modelPredictionResult.error &&
    modelPredictionResult.error.code !== "42P01" &&
    modelPredictionResult.error.code !== "42703"
  ) {
    return { data: null, error: modelPredictionResult.error.message };
  }

  const confidenceRows = (confidenceResult.data ?? []) as Array<Record<string, unknown>>;
  const delayedRows = (delayedProjectionResult.data ?? []) as Array<Record<string, unknown>>;
  const modelPredictionRows = (modelPredictionResult.data ?? []) as Array<Record<string, unknown>>;

  const confidenceByExternal = new Map<string, number>();

  for (const row of confidenceRows) {
    const externalId =
      typeof row.externaladid === "string" && row.externaladid.length > 0
        ? row.externaladid
        : null;

    if (!externalId) {
      continue;
    }

    confidenceByExternal.set(externalId, toNumber(row.confidence_score));
  }

  const predictedByExternal = new Map<string, number>();

  for (const row of delayedRows) {
    const externalId =
      typeof row.externaladid === "string" && row.externaladid.length > 0
        ? row.externaladid
        : null;

    if (!externalId) {
      continue;
    }

    predictedByExternal.set(externalId, toNumber(row.predicted_revenue_7d));
  }

  const conversationInsights: Record<string, unknown>[] = [];

  for (const row of modelPredictionRows) {
    const prediction = toNumber(row.prediction);

    if (prediction < 0.7) {
      continue;
    }

    const confidenceScore = Math.max(toNumber(row.confidence), prediction);
    const scorePct = Math.round(prediction * 100);
    const entityId = typeof row.entity_id === "string" ? row.entity_id : "";
    const recordedAt = typeof row.recorded_at === "string" ? row.recorded_at : new Date().toISOString();

    conversationInsights.push({
      insight_type: "conversation_score",
      severity: prediction >= 0.85 ? "high" : "medium",
      message: `Conversas Score >0.7 (${scorePct}%)`,
      recommendation:
        entityId.length > 0
          ? `Priorize follow-up da conversa ${entityId.slice(0, 8)} para acelerar fechamento.`
          : "Priorize follow-up nas conversas com maior score.",
      gap_value: 0,
      confidence_score: confidenceScore,
      predicted_revenue_7d: 0,
      generated_at: recordedAt,
    });
  }

  const rawInsights = (insightsResult.data ?? []) as Record<string, unknown>[];
  const enrichedInsights: Record<string, unknown>[] = rawInsights.map((row) => {
    const externalId =
      typeof row.external_ad_id === "string" && row.external_ad_id.length > 0
        ? row.external_ad_id
        : typeof row.externaladid === "string" && row.externaladid.length > 0
          ? row.externaladid
          : null;

    const confidenceScore = externalId ? confidenceByExternal.get(externalId) : undefined;
    const predictedRevenue = externalId ? predictedByExternal.get(externalId) : undefined;

    return {
      ...row,
      confidence_score: confidenceScore ?? toNumber(row.confidence_score),
      predicted_revenue_7d: predictedRevenue ?? 0,
    } as Record<string, unknown>;
  });

  const insights: Record<string, unknown>[] = [...conversationInsights, ...enrichedInsights];

  const wastedTotal = insights.reduce((sum, row) => {
    const snakeType = typeof row.insight_type === "string" ? row.insight_type.toLowerCase() : "";
    const camelType = typeof row.insighttype === "string" ? row.insighttype.toLowerCase() : "";
    const insightType = snakeType || camelType;

    return insightType === "moneyleak" || insightType === "money_leak"
      ? sum + toNumber(row.gap_value)
      : sum;
  }, 0);

  const avgConfidence = insights.length > 0
    ? insights.reduce((sum, row) => sum + toNumber(row.confidence_score), 0) / insights.length
    : 0;

  const predictedRevenue = insights.reduce((current, row) => {
    if (current > 0) {
      return current;
    }

    return toNumber(row.predicted_revenue_7d);
  }, 0);

  return {
    data: {
      radar: (radarResult.data ?? []) as Record<string, unknown>[],
      projection: (projectionResult.data ?? []) as Record<string, unknown>[],
      insights,
      metrics: {
        wasted_total: wastedTotal,
        avg_confidence: avgConfidence,
        predicted_revenue: predictedRevenue,
      },
    },
    error: null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const requestedTenantId = getRequestedTenantId(request);

  if (!requestedTenantId) {
    return NextResponse.json(
      { error: "tenant_id is required (query param or x-tenant-id header)." },
      { status: 400 }
    );
  }

  if (!isValidUuid(requestedTenantId)) {
    return NextResponse.json(
      { error: "tenant_id must be a valid UUID." },
      { status: 400 }
    );
  }

  const { supabase, tenantId } = auth.context;

  if (tenantId !== requestedTenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const payloadResult = await fetchRadarPayload({
    supabase,
    tenantId,
  });

  if (payloadResult.error) {
    return NextResponse.json({ error: payloadResult.error }, { status: 500 });
  }

  return NextResponse.json(payloadResult.data);
}
