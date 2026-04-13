import { redirect } from "next/navigation";
import DashboardClient from "@/components/dashboard/DashboardClient";
import type { ActivationContext } from "@/lib/dashboard/activation-context";
import type { DashboardHandoffContext } from "@/lib/dashboard/handoff-context";
import { createClient } from "@/lib/supabase/server";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

const EMPTY_HANDOFF: DashboardHandoffContext = {
  headline: null,
  summary: null,
  nextAction: null,
  confidenceLevel: null,
  setupMode: null,
  syncStatus: null,
  integrationStatus: null,
  firstDashboardSeenAt: null,
  handoffDismissedAt: null,
  shouldShowHandoff: false,
};

const EMPTY_ACTIVATION: ActivationContext = {
  goal: null,
  bestAd: null,
  recommendation: null,
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login?next=%2Fdashboard");
  }

  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();
  const destination = flowGate.decision?.destination ?? null;

  if (destination?.startsWith("/paywall")) {
    redirect("/dashboard/tracking-links");
  }

  if (destination && destination !== "/dashboard") {
    redirect(destination);
  }

  return (
    <DashboardClient
      handoff={EMPTY_HANDOFF}
      activation={EMPTY_ACTIVATION}
      serverWarning={null}
    />
  );
}