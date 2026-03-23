import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

const RADAR_LIMIT = 100;
const PROJECTION_LIMIT = 100;
const INSIGHTS_LIMIT = 200;

function isSchemaCompatibilityError(code: string | null | undefined): boolean {
  const normalized = (code ?? "").toUpperCase();
  return normalized === "42P01" || normalized === "42703" || normalized === "PGRST204";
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

export async function GET(request: NextRequest) {
  const authRequest = sanitizeRequestForSessionTenant(request);
  const auth = await requireTenantContext(authRequest);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const [radarResult, projectionResult, insightResult] = await Promise.all([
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
  ]);

  if (radarResult.error) {
    const status = isSchemaCompatibilityError(radarResult.error.code) ? 503 : 500;
    return NextResponse.json(
      {
        error: "Failed to read ad_profit_radar.",
        source: "ad_profit_radar",
        details: radarResult.error.message,
      },
      { status }
    );
  }

  if (projectionResult.error) {
    const status = isSchemaCompatibilityError(projectionResult.error.code) ? 503 : 500;
    return NextResponse.json(
      {
        error: "Failed to read ad_profit_projection.",
        source: "ad_profit_projection",
        details: projectionResult.error.message,
      },
      { status }
    );
  }

  if (insightResult.error) {
    const status = isSchemaCompatibilityError(insightResult.error.code) ? 503 : 500;
    return NextResponse.json(
      {
        error: "Failed to read ad_insight_feed.",
        source: "ad_insight_feed",
        details: insightResult.error.message,
      },
      { status }
    );
  }

  return NextResponse.json({
    radar: radarResult.data ?? [],
    projection: projectionResult.data ?? [],
    insights: insightResult.data ?? [],
  });
}
