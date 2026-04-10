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
  decision: string;
  source: "ad_profit_radar" | "attribution_results";
  missingCanonicalSpend: boolean;
}) {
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
    decision: row.decision.toUpperCase(),
    confidence:
      row.source === "attribution_results" || row.missingCanonicalSpend
        ? "low"
        : "medium",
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

  const [radarResult, projectionResult, insightResult, trackingLinksResult] =
    await Promise.all([
      supabase
        .from("ad_profit_radar")
        .select("*")
        .eq("tenant_id", tenantId)
        .limit(RADAR_LIMIT),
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

  if (radarResult.error) {
    const status = isSchemaCompatibilityError(radarResult.error.code)
      ? 503
      : 500;

    return NextResponse.json(
      {
        error: "Não foi possível ler ad_profit_radar.",
        source: "ad_profit_radar",
        details: radarResult.error.message,
      },
      { status }
    );
  }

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

  let radar = (radarResult.data ?? []) as Array<Record<string, unknown>>;
  let radar_source = "ad_profit_radar";
  let radar_warning: string | null = null;

  if (radar.length === 0) {
    const serving = await fetchServingRadarRows({
      supabase,
      tenantId,
      limit: RADAR_LIMIT,
    });

    if (serving.error) {
      radar_warning = serving.error;
      radar_source = "empty";
    } else {
      radar = serving.rows.map(toLegacyRadarRow);
      radar_source = `serving:${serving.mode}`;
      radar_warning = serving.warning;
    }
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
    insights: insightResult.data ?? [],
    radar_source,
    radar_warning,
    total_tracking_links_count,
    active_tracking_links_count,
  });
}