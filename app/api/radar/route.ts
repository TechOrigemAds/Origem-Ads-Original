import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

const LIMIT = 100;

type RadarResponse = {
  radar: Record<string, unknown>[];
  projection: Record<string, unknown>[];
  insights: Record<string, unknown>[];
  metrics: {
    wasted_total: number;
    avg_confidence: number;
    predicted_revenue: number;
  };
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function getRequestedTenantId(request: NextRequest): string | null {
  const headerTenantId = request.headers.get("x-tenant-id")?.trim() ?? "";

  if (headerTenantId) {
    return headerTenantId;
  }

  const queryTenantId = request.nextUrl.searchParams.get("tenant_id")?.trim() ?? "";
  return queryTenantId || null;
}

async function fetchRadarPayload(params: {
  supabase: SupabaseClient;
  tenantId: string;
}): Promise<{ data: RadarResponse | null; error: string | null }> {
  const { supabase, tenantId } = params;

  const [radarResult, projectionResult, insightsResult, confidenceResult, delayedProjectionResult] = await Promise.all([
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

  const confidenceRows = (confidenceResult.data ?? []) as Array<Record<string, unknown>>;
  const delayedRows = (delayedProjectionResult.data ?? []) as Array<Record<string, unknown>>;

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

  const rawInsights = (insightsResult.data ?? []) as Record<string, unknown>[];
  const insights: Record<string, unknown>[] = rawInsights.map((row) => {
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

  const predictedRevenue = toNumber(insights[0]?.predicted_revenue_7d);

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
