import { redirect } from "next/navigation";
import DashboardClient from "@/components/dashboard/DashboardClient";
import type { ActivationContext } from "@/lib/dashboard/activation-context";
import type { DashboardHandoffContext } from "@/lib/dashboard/handoff-context";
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
  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fdashboard");
  }

  if (!flowGate.decision) {
    redirect("/paywall?entry=preview_blocked");
  }

  if (flowGate.decision.destination !== "/dashboard") {
    redirect(flowGate.decision.destination);
  }

  return (
    <DashboardClient
      handoff={EMPTY_HANDOFF}
      activation={EMPTY_ACTIVATION}
      serverWarning={null}
    />
  );
}
