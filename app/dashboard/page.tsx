import { redirect } from "next/navigation";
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
import { getInsightContext } from "@/lib/onboarding/insight-context";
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

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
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

  let handoff = EMPTY_HANDOFF;
  let activation = EMPTY_ACTIVATION;
  let serverWarning: string | null = null;
  const params = await searchParams;
  const entry = toSingle(params.entry);

  try {
    [handoff, activation] = await Promise.all([
      getDashboardHandoffContext(),
      getActivationContext(),
    ]);

    if (!handoff.shouldShowHandoff && entry === "preview") {
      const insight = await getInsightContext();
      handoff = {
        headline: insight.headline,
        summary: insight.summary,
        nextAction: insight.nextAction,
        confidenceLevel: insight.confidenceLevel,
        setupMode: insight.setupMode,
        syncStatus: insight.syncStatus,
        integrationStatus: insight.integrationStatus,
        firstDashboardSeenAt: "preview-entry",
        handoffDismissedAt: null,
        shouldShowHandoff: true,
      };
    }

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

