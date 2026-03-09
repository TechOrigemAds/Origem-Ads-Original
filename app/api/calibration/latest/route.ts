import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

type Channel = "meta_ads" | "google_ads";

type SummaryRow = {
  latest_estimated_lift: number | string | null;
  latest_lift_pct: number | string | null;
  latest_p_value: number | string | null;
  latest_test_conversions: number | string | null;
  latest_control_conversions: number | string | null;
  latest_period_start: string | null;
  latest_period_end: string | null;
};

function asFiniteNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function roundNumber(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function buildConfidence(pValue: number): string {
  if (pValue < 0.05) {
    return "95%";
  }

  if (pValue < 0.1) {
    return "90%";
  }

  return "60%";
}

function parseChannel(value: string | null): Channel | null {
  if (!value) {
    return "meta_ads";
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "meta_ads" || normalized === "google_ads") {
    return normalized as Channel;
  }

  return null;
}

function channelLabel(channel: Channel): string {
  return channel === "google_ads" ? "Google" : "Meta";
}

function buildRecommendation(lift: number, pValue: number, channel: Channel): string {
  const label = channelLabel(channel);

  if (lift > 0.1 && pValue < 0.05) {
    return `+15% budget ${label}`;
  }

  if (lift > 0 && pValue < 0.1) {
    return `+5% budget ${label}`;
  }

  if (lift < 0 && pValue < 0.1) {
    return `-10% budget ${label}`;
  }

  return `Manter budget ${label}`;
}

export async function GET(request: NextRequest) {
  const channel = parseChannel(request.nextUrl.searchParams.get("channel"));

  if (!channel) {
    return NextResponse.json({ error: "channel deve ser 'meta_ads' ou 'google_ads'." }, { status: 400 });
  }

  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const { data, error } = await supabase
    .from("calibration_summary")
    .select(
      "latest_estimated_lift,latest_lift_pct,latest_p_value,latest_test_conversions,latest_control_conversions,latest_period_start,latest_period_end"
    )
    .eq("tenant_id", tenantId)
    .eq("channel", channel)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ ok: true, empty: true, channel });
  }

  const row = data as SummaryRow;

  const liftFromEstimated = asFiniteNumber(row.latest_estimated_lift);
  const liftFromPct = asFiniteNumber(row.latest_lift_pct);

  const lift =
    liftFromEstimated ?? (liftFromPct !== null ? roundNumber(liftFromPct / 100, 4) : null);

  const pValue = asFiniteNumber(row.latest_p_value);

  if (lift === null || pValue === null) {
    return NextResponse.json({ ok: true, empty: true });
  }

  const testConversions = asFiniteNumber(row.latest_test_conversions) ?? 0;
  const controlConversions = asFiniteNumber(row.latest_control_conversions) ?? 0;

  return NextResponse.json({
    ok: true,
    empty: false,
    channel,
    lift: roundNumber(lift, 4),
    p_value: roundNumber(pValue, 3),
    test_conversions: roundNumber(testConversions, 0),
    control_conversions: roundNumber(controlConversions, 0),
    recommendation: buildRecommendation(lift, pValue, channel),
    confidence: buildConfidence(pValue),
    period_start: row.latest_period_start,
    period_end: row.latest_period_end,
  });
}
