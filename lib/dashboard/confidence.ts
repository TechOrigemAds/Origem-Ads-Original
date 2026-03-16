import type { SupabaseClient } from "@supabase/supabase-js";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardOverview } from "@/lib/dashboard/overview";

export type DashboardEvidenceCounts = {
  trackingLinks: number | null;
  clickEvents: number | null;
  orders: number | null;
  ordersWithPhoneHash: number | null;
  attributionResults: number | null;
};

export type DashboardConfidenceLevel =
  | "initial"
  | "connected"
  | "attributed"
  | "reinforced";

export type DashboardConfidenceModel = {
  level: DashboardConfidenceLevel;
  label: string;
  reason: string;
};

async function safeCount(
  queryFactory: () => Promise<{ count: number | null; error: { code?: string; message?: string } | null }>
): Promise<number | null> {
  try {
    const { count, error } = await queryFactory();

    if (error) {
      return null;
    }

    return typeof count === "number" ? count : 0;
  } catch {
    return null;
  }
}

export async function fetchDashboardEvidenceCounts(
  supabase: SupabaseClient
): Promise<DashboardEvidenceCounts> {
  const [trackingLinks, clickEvents, orders, ordersWithPhoneHash, attributionResults] =
    await Promise.all([
      safeCount(() =>
        supabase.from("tracking_links").select("*", { count: "exact", head: true })
      ),
      safeCount(() =>
        supabase.from("click_events").select("*", { count: "exact", head: true })
      ),
      safeCount(() => supabase.from("orders").select("*", { count: "exact", head: true })),
      safeCount(() =>
        supabase
          .from("orders")
          .select("*", { count: "exact", head: true })
          .not("phone_hash", "is", null)
      ),
      safeCount(() =>
        supabase.from("attribution_results").select("*", { count: "exact", head: true })
      ),
    ]);

  return {
    trackingLinks,
    clickEvents,
    orders,
    ordersWithPhoneHash,
    attributionResults,
  };
}

export function deriveDashboardConfidence(params: {
  overview: DashboardOverview;
  evidence: DashboardEvidenceCounts | null;
}): DashboardConfidenceModel {
  const { overview, evidence } = params;

  const hasDecisionSignal =
    overview.ads.length > 0 ||
    overview.insights.length > 0 ||
    overview.summary.total_ads > 0;
  const clickCount = evidence?.clickEvents ?? null;
  const orderCount = evidence?.orders ?? null;
  const attributedCount = evidence?.attributionResults ?? null;
  const ordersWithPhoneHash = evidence?.ordersWithPhoneHash ?? null;

  if (hasDecisionSignal && (attributedCount ?? 0) > 0 && (ordersWithPhoneHash ?? 0) > 0) {
    return {
      level: "reinforced",
      label: dashboardCopy.banner.confidenceLevels.reinforced,
      reason: dashboardCopy.banner.confidenceReasons.reinforced,
    };
  }

  if (hasDecisionSignal && ((attributedCount ?? 0) > 0 || (orderCount ?? 0) > 0)) {
    return {
      level: "attributed",
      label: dashboardCopy.banner.confidenceLevels.attributed,
      reason: dashboardCopy.banner.confidenceReasons.attributed,
    };
  }

  if (hasDecisionSignal && (clickCount ?? 0) > 0) {
    return {
      level: "connected",
      label: dashboardCopy.banner.confidenceLevels.connected,
      reason: dashboardCopy.banner.confidenceReasons.connected,
    };
  }

  return {
    level: "initial",
    label: dashboardCopy.banner.confidenceLevels.initial,
    reason: hasDecisionSignal
      ? dashboardCopy.banner.confidenceReasons.initial
      : dashboardCopy.banner.confidenceReasons.empty,
  };
}
