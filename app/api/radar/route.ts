import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";

type RadarRow = {
  tenant_id: string;
  ad_account_id: string;
  account_ref: string | null;
  account_name: string | null;
  platform: string | null;
  status: string | null;
  investment_30d: number | null;
  revenue_30d: number | null;
  conversions_30d: number | null;
  roi_30d: number | null;
  profit_30d: number | null;
};

type ProjectionRow = {
  tenant_id: string;
  ad_account_id: string;
  platform: string | null;
  account_name: string | null;
  average_ticket: number | null;
  conversions_7d: number | null;
  revenue_7d: number | null;
  investment_7d: number | null;
  conversions_30d: number | null;
  revenue_30d: number | null;
  investment_30d: number | null;
  projected_conversions_30d: number | null;
  projected_revenue_30d: number | null;
  projected_profit_30d: number | null;
};

type InsightRow = {
  tenant_id: string;
  ad_id: string;
  ad_name: string | null;
  platform: string | null;
  period_start: string | null;
  period_end: string | null;
  decision: string | null;
  confidence: string | null;
  roi_30d: number | null;
  revenue_30d: number | null;
  spend_30d: number | null;
  conversions_30d: number | null;
  gross_profit_30d: number | null;
  insight_type: string | null;
  recommendation: string | null;
  rationale: string | null;
  generated_at: string | null;
};

type RadarResponse = {
  radar: RadarRow[];
  projection: ProjectionRow[];
  insights: InsightRow[];
};

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 200;

function getSafeLimit(request: NextRequest): number {
  const rawLimit = request.nextUrl.searchParams.get("limit");
  const parsed = Number.parseInt(rawLimit ?? "", 10);

  if (!Number.isFinite(parsed)) {
    return DEFAULT_LIMIT;
  }

  return Math.min(MAX_LIMIT, Math.max(1, parsed));
}

function isUndefinedColumnError(error: { code?: string } | null): boolean {
  return error?.code === "42703";
}

async function fetchRadarRows(params: {
  supabase: SupabaseClient;
  tenantId: string;
  limit: number;
}): Promise<{ data: RadarRow[]; error: string | null }> {
  const { supabase, tenantId, limit } = params;

  const selectClause =
    "tenant_id, ad_account_id, account_ref, account_name, platform, status, investment_30d, revenue_30d, conversions_30d, roi_30d, profit_30d";

  const orderedBy7d = await supabase
    .from("ad_profit_radar")
    .select(selectClause)
    .eq("tenant_id", tenantId)
    .order("profit_7d", { ascending: false })
    .limit(limit);

  if (!orderedBy7d.error) {
    return {
      data: (orderedBy7d.data ?? []) as RadarRow[],
      error: null,
    };
  }

  if (!isUndefinedColumnError(orderedBy7d.error)) {
    return {
      data: [],
      error: orderedBy7d.error.message,
    };
  }

  const orderedBy30d = await supabase
    .from("ad_profit_radar")
    .select(selectClause)
    .eq("tenant_id", tenantId)
    .order("profit_30d", { ascending: false })
    .limit(limit);

  if (orderedBy30d.error) {
    return {
      data: [],
      error: orderedBy30d.error.message,
    };
  }

  return {
    data: (orderedBy30d.data ?? []) as RadarRow[],
    error: null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireTenantContext(request);

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase, tenantId } = auth.context;
    const limit = getSafeLimit(request);

    const [radarResult, projectionResult, insightResult] = await Promise.all([
      fetchRadarRows({ supabase, tenantId, limit }),
      supabase
        .from("ad_profit_projection")
        .select(
          "tenant_id, ad_account_id, platform, account_name, average_ticket, conversions_7d, revenue_7d, investment_7d, conversions_30d, revenue_30d, investment_30d, projected_conversions_30d, projected_revenue_30d, projected_profit_30d"
        )
        .eq("tenant_id", tenantId)
        .order("projected_revenue_30d", { ascending: false })
        .limit(limit),
      supabase
        .from("ad_insight_feed")
        .select(
          "tenant_id, ad_id, ad_name, platform, period_start, period_end, decision, confidence, roi_30d, revenue_30d, spend_30d, conversions_30d, gross_profit_30d, insight_type, recommendation, rationale, generated_at"
        )
        .eq("tenant_id", tenantId)
        .order("generated_at", { ascending: false })
        .limit(limit),
    ]);

    if (radarResult.error) {
      return NextResponse.json({ error: radarResult.error }, { status: 500 });
    }

    if (projectionResult.error) {
      return NextResponse.json({ error: projectionResult.error.message }, { status: 500 });
    }

    if (insightResult.error) {
      return NextResponse.json({ error: insightResult.error.message }, { status: 500 });
    }

    const payload: RadarResponse = {
      radar: radarResult.data,
      projection: (projectionResult.data ?? []) as ProjectionRow[],
      insights: (insightResult.data ?? []) as InsightRow[],
    };

    return NextResponse.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
