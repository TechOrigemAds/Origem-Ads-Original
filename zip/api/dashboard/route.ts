import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

type DashboardCacheRow = {
  ad_id: string;
  ad_name: string | null;
  roas_7d: number | null;
  roas_30d: number | null;
  total_sales: number | null;
  approval_rate: number | null;
  net_revenue: number | null;
  fatigue_score: number | null;
  decision: string | null;
  confidence: string | null;
  updated_at: string | null;
};

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const { data: rows, error } = await supabase
    .from("dashboard_cache")
    .select(
      "ad_id, ad_name, roas_7d, roas_30d, total_sales, approval_rate, net_revenue, fatigue_score, decision, confidence, updated_at"
    )
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const normalizedRows = (rows ?? []) as DashboardCacheRow[];

  const weeklyProfit = normalizedRows.reduce(
    (acc, row) => acc + Number(row.net_revenue ?? 0),
    0
  );

  const cards = normalizedRows.map((row) => ({
    ad_id: row.ad_id,
    ad_name: row.ad_name ?? "Anúncio",
    roas_7d: Number(row.roas_7d ?? 0),
    roas_30d: Number(row.roas_30d ?? 0),
    roas: Number(row.roas_30d ?? 0),
    total_sales: Number(row.total_sales ?? 0),
    approval_rate: Number(row.approval_rate ?? 0),
    net_revenue: Number(row.net_revenue ?? 0),
    fatigue_score: Number(row.fatigue_score ?? 0),
    decision: (row.decision ?? "pause").toLowerCase(),
    confidence: (row.confidence ?? "low").toLowerCase(),
    updated_at: row.updated_at,
  }));

  return NextResponse.json({
    weekly_profit: Number(weeklyProfit.toFixed(2)),
    cards,
    generated_at: new Date().toISOString(),
  });
}
