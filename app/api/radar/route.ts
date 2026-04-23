import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { fetchServingRadarRows } from "@/lib/radar-serving";

export const runtime = "nodejs";

const RADAR_LIMIT = 100;
const PROJECTION_LIMIT = 100;
const INSIGHTS_LIMIT = 200;

type TrackingLinkLight = {
  active: boolean | null;
  archived_at: string | null;
};

function isSchemaCompatibilityError(code: string | null | undefined): boolean {
  const normalized = (code ?? "").toUpperCase();
  return (
    normalized === "42P01" ||
    normalized === "42703" ||
    normalized === "PGRST204"
  );
}

function sanitizeRequestForSessionTenant(request: NextRequest): NextRequest {
  const sanitizedUrl = new URL(request.url);
  sanitizedUrl.searchParams.delete("tenant_id");

  const headers = new Headers(request.headers);
  headers.delete("x-tenant-id");

  return new NextRequest(sanitizedUrl.toString(), {
    method: request.method,
    headers,
  });
}

function toLegacyRadarRow(row: {
  adId: string;
  spend: number;
  revenue: number;
  conversions: number;
  profit: number;
  roas: number;
  action: string;
  decision: string;
  explanation: string;
  confidence: "low" | "medium" | "high";
  confidenceScore: number;
  source: "ad_profit_radar" | "attribution_results";
  missingCanonicalSpend: boolean;
  hasActiveTrackingLink: boolean | null;
  collectionState: "collecting_now" | "historical_no_active_link" | "unknown";
}) {
  const confidence =
    row.source === "attribution_results" || row.missingCanonicalSpend
      ? "low"
      : row.confidence;
  const confidenceScore =
    row.source === "attribution_results" || row.missingCanonicalSpend
      ? Math.min(row.confidenceScore, 0.4)
      : row.confidenceScore;

  return {
    ad_account_id: row.adId,
    account_ref: row.adId,
    account_name: `Anúncio ${row.adId.slice(0, 8)}`,
    platform: "meta",
    status: "active",
    investment_30d: row.spend,
    revenue_30d: row.revenue,
    conversions_30d: row.conversions,
    roi_30d: row.roas,
    profit_30d: row.profit,
    action: row.action.toUpperCase(),
    decision: row.decision.toUpperCase(),
    explanation: row.explanation,
    confidence,
    confidence_score: confidenceScore,
    has_active_tracking_link: row.hasActiveTrackingLink,
    collection_state: row.collectionState,
    is_collecting_now: row.collectionState === "collecting_now",
  };
}

function toNormalizedInsightRow(row: Record<string, unknown>) {
  const actionRaw =
    typeof row.action === "string" && row.action.trim()
      ? row.action
      : typeof row.decision === "string" && row.decision.trim()
        ? row.decision
        : "observe";
  const explanationRaw =
    typeof row.explanation === "string" && row.explanation.trim()
      ? row.explanation
      : typeof row.reason === "string" && row.reason.trim()
        ? row.reason
        : typeof row.message === "string" && row.message.trim()
          ? row.message
          : "Sem explicação disponível.";
  const parsedScore = Number(row.confidence_score);
  const confidenceScore =
    Number.isFinite(parsedScore) && parsedScore >= 0
      ? parsedScore <= 1
        ? parsedScore
        : parsedScore <= 100
          ? parsedScore / 100
          : 0.3
      : 0.3;
  const confidence =
    typeof row.confidence === "string" && row.confidence.trim()
      ? row.confidence
      : confidenceScore >= 0.75
        ? "high"
        : confidenceScore >= 0.45
          ? "medium"
          : "low";

  return {
    ...row,
    action: actionRaw,
    decision:
      typeof row.decision === "string" && row.decision.trim()
        ? row.decision
        : actionRaw,
    explanation: explanationRaw,
    confidence_score: confidenceScore,
    confidence,
  };
}

function isOperationalTrackingLink(item: TrackingLinkLight): boolean {
  return item.active !== false && item.archived_at == null;
}

export async function GET(request: NextRequest) {
  const authRequest = sanitizeRequestForSessionTenant(request);
  const auth = await requireTenantContext(authRequest);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const [serving, projectionResult, insightResult, trackingLinksResult] =
    await Promise.all([
      fetchServingRadarRows({
        supabase,
        tenantId,
        limit: RADAR_LIMIT,
      }),
      supabase
        .from("ad_profit_projection")
        .select("*")
        .eq("tenant_id", tenantId)
        .limit(PROJECTION_LIMIT),
      supabase
        .from("ad_insight_feed")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("generated_at", { ascending: false })
        .limit(INSIGHTS_LIMIT),
      supabase
        .from("tracking_links")
        .select("active, archived_at")
        .eq("tenant_id", tenantId),
    ]);

  if (projectionResult.error) {
    const status = isSchemaCompatibilityError(projectionResult.error.code)
      ? 503
      : 500;

    return NextResponse.json(
      {
        error: "Não foi possível ler ad_profit_projection.",
        source: "ad_profit_projection",
        details: projectionResult.error.message,
      },
      { status }
    );
  }

  if (insightResult.error) {
    const status = isSchemaCompatibilityError(insightResult.error.code)
      ? 503
      : 500;

    return NextResponse.json(
      {
        error: "Não foi possível ler ad_insight_feed.",
        source: "ad_insight_feed",
        details: insightResult.error.message,
      },
      { status }
    );
  }

  let radar: Array<Record<string, unknown>> = [];
  let radar_source = "empty";
  let radar_warning: string | null = null;
  let collecting_rows_count: number | null = null;
  let historical_rows_count: number | null = null;
  let unknown_rows_count: number | null = null;

  if (serving.error) {
    radar_warning = serving.error;
  } else {
    radar = serving.rows.map(toLegacyRadarRow);
    radar_source = `serving:${serving.mode}`;
    radar_warning = serving.warning;
    collecting_rows_count = serving.rows.filter(
      (row) => row.collectionState === "collecting_now"
    ).length;
    historical_rows_count = serving.rows.filter(
      (row) => row.collectionState === "historical_no_active_link"
    ).length;
    unknown_rows_count = serving.rows.filter(
      (row) => row.collectionState === "unknown"
    ).length;
  }

  let total_tracking_links_count: number | null = null;
  let active_tracking_links_count: number | null = null;

  if (!trackingLinksResult.error) {
    const items = (trackingLinksResult.data ?? []) as TrackingLinkLight[];

    total_tracking_links_count = items.length;
    active_tracking_links_count = items.filter((item) =>
      isOperationalTrackingLink(item)
    ).length;
  }

  return NextResponse.json({
    radar,
    projection: projectionResult.data ?? [],
    insights: (insightResult.data ?? []).map((row) =>
      toNormalizedInsightRow(row as Record<string, unknown>)
    ),
    radar_source,
    radar_warning,
    total_tracking_links_count,
    active_tracking_links_count,
    collecting_rows_count,
    historical_rows_count,
    unknown_rows_count,
  });
}
