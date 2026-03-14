import DashboardClient from "@/components/dashboard/DashboardClient";
import { markDashboardHandoffSeenAction } from "@/app/dashboard/actions";
import {
  getActivationContext,
  type ActivationContext,
} from "@/lib/dashboard/activation-context";
import {
  getDashboardHandoffContext,
  type DashboardHandoffContext,
} from "@/lib/dashboard/handoff-context";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";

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
  let handoff = EMPTY_HANDOFF;
  let activation = EMPTY_ACTIVATION;
  let serverWarning: string | null = null;

  try {
    [handoff, activation] = await Promise.all([
      getDashboardHandoffContext(),
      getActivationContext(),
    ]);

    if (handoff.shouldShowHandoff && !handoff.firstDashboardSeenAt) {
      try {
        await markDashboardHandoffSeenAction();
      } catch {
        // Keep dashboard rendering even if handoff seen marker fails.
      }
    }
  } catch {
    serverWarning = dashboardCopy.error.serverContextMessage;
  }

  return (
    <DashboardClient
      handoff={handoff}
      activation={activation}
      serverWarning={serverWarning}
    />
  );
}
