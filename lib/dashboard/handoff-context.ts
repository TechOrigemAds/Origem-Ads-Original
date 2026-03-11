import { createClient } from "@/lib/supabase/server";

export type DashboardHandoffContext = {
  headline: string | null;
  summary: string | null;
  nextAction: string | null;
  confidenceLevel: "low" | "medium" | "high" | null;
  setupMode: string | null;
  syncStatus: string | null;
  integrationStatus: string | null;
  firstDashboardSeenAt: string | null;
  handoffDismissedAt: string | null;
  shouldShowHandoff: boolean;
};

export async function getDashboardHandoffContext(): Promise<DashboardHandoffContext> {
  const supabase = await createClient();

  const [{ data: insight }, { data: sync }, { data: readiness }, { data: handoff }] =
    await Promise.all([
      supabase
        .from("onboarding_insights")
        .select(
          "headline, summary, next_action, confidence_level, setup_mode_snapshot, sync_status_snapshot"
        )
        .maybeSingle(),
      supabase.from("onboarding_sync_runs").select("sync_status").maybeSingle(),
      supabase
        .from("integration_readiness")
        .select("integration_status")
        .maybeSingle(),
      supabase
        .from("dashboard_handoffs")
        .select("first_dashboard_seen_at, handoff_dismissed_at")
        .maybeSingle(),
    ]);

  const shouldShowHandoff =
    Boolean(insight?.headline) &&
    (!handoff?.first_dashboard_seen_at || !handoff?.handoff_dismissed_at);

  return {
    headline: insight?.headline ?? null,
    summary: insight?.summary ?? null,
    nextAction: insight?.next_action ?? null,
    confidenceLevel: (insight?.confidence_level ?? null) as
      | "low"
      | "medium"
      | "high"
      | null,
    setupMode: insight?.setup_mode_snapshot ?? null,
    syncStatus: sync?.sync_status ?? insight?.sync_status_snapshot ?? null,
    integrationStatus: readiness?.integration_status ?? null,
    firstDashboardSeenAt: handoff?.first_dashboard_seen_at ?? null,
    handoffDismissedAt: handoff?.handoff_dismissed_at ?? null,
    shouldShowHandoff,
  };
}
