import { NextRequest, NextResponse } from "next/server";
import {
  enforceApiPlanRateLimit,
  requireApiKeyContext,
} from "@/lib/api-key-auth";

type Channel = "meta_ads" | "google_ads";

type CalibrationSummaryRow = {
  channel: Channel;
  latest_lift_pct: number | string | null;
  latest_p_value: number | string | null;
  latest_test_conversions: number | string | null;
  latest_control_conversions: number | string | null;
  latest_period_start: string | null;
  latest_period_end: string | null;
  latest_statistical_significance: boolean | null;
  latest_created_at: string | null;
};

function asFiniteNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseChannel(value: string | null): Channel | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "meta_ads" || normalized === "google_ads") {
    return normalized as Channel;
  }

  return null;
}

function isSchemaFallbackError(errorCode: string | null | undefined): boolean {
  return errorCode === "42P01" || errorCode === "42703";
}

export async function GET(request: NextRequest) {
  const auth = await requireApiKeyContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const channel = parseChannel(request.nextUrl.searchParams.get("channel"));

  if (request.nextUrl.searchParams.has("channel") && !channel) {
    return NextResponse.json(
      { error: "channel must be meta_ads or google_ads." },
      { status: 400 }
    );
  }

  const rate = await enforceApiPlanRateLimit({
    supabase: auth.context.supabase,
    planTier: auth.context.planTier,
    scope: "api:attribution",
    identifier: `api-user:${auth.context.userId}`,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "rate_limit_exceeded",
        plan: rate.planTier,
        daily_limit: rate.dailyLimit,
        request_count: rate.requestCount,
        retry_after_seconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  let query = auth.context.supabase
    .from("calibration_summary")
    .select(
      "channel,latest_lift_pct,latest_p_value,latest_test_conversions,latest_control_conversions,latest_period_start,latest_period_end,latest_statistical_significance,latest_created_at"
    )
    .eq("tenant_id", auth.context.tenantId)
    .order("latest_period_end", { ascending: false });

  if (channel) {
    query = query.eq("channel", channel);
  }

  const { data, error } = await query;

  if (error && !isSchemaFallbackError(error.code)) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = ((data ?? []) as CalibrationSummaryRow[]).map((row) => ({
    channel: row.channel,
    lift_pct: asFiniteNumber(row.latest_lift_pct),
    p_value: asFiniteNumber(row.latest_p_value),
    test_conversions: asFiniteNumber(row.latest_test_conversions),
    control_conversions: asFiniteNumber(row.latest_control_conversions),
    period_start: row.latest_period_start,
    period_end: row.latest_period_end,
    statistical_significance: row.latest_statistical_significance ?? false,
    generated_at: row.latest_created_at,
  }));

  return NextResponse.json({
    ok: true,
    endpoint: "/attribution",
    pricing: {
      currency: "BRL",
      attribution_per_use_brl: 0.15,
      mode: auth.context.planTier === "pro" ? "included_in_pro" : "pay_per_use",
    },
    plan: auth.context.planTier,
    rate_limit: {
      daily_limit: rate.dailyLimit,
      request_count: rate.requestCount,
      remaining: rate.remaining,
      retry_after_seconds: rate.retryAfterSeconds,
    },
    headers_required: ["X-API-KEY"],
    data: rows,
  });
}
