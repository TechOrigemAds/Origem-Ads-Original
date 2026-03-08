import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

const LIMIT = 100;

type RadarResponse = {
  radar: Record<string, unknown>[];
  projection: Record<string, unknown>[];
  insights: Record<string, unknown>[];
};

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

  const [radarResult, projectionResult, insightsResult] = await Promise.all([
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

  return {
    data: {
      radar: (radarResult.data ?? []) as Record<string, unknown>[],
      projection: (projectionResult.data ?? []) as Record<string, unknown>[],
      insights: (insightsResult.data ?? []) as Record<string, unknown>[],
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
