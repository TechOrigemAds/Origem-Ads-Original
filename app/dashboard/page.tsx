import { redirect } from "next/navigation";
import DashboardClient from "@/components/dashboard/DashboardClient";
import { getActivationContext } from "@/lib/dashboard/activation-context";
import { getDashboardHandoffContext } from "@/lib/dashboard/handoff-context";
import { createClient } from "@/lib/supabase/server";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

type TrackingLinkCollectionRow = {
  active: boolean | null;
  archived_at: string | null;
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

  const [handoff, activation, trackingLinksResult] = await Promise.all([
    getDashboardHandoffContext(),
    getActivationContext(),
    supabase.from("tracking_links").select("active, archived_at"),
  ]);

  let totalTrackingLinksCount: number | null = null;
  let activeTrackingLinksCount: number | null = null;

  if (!trackingLinksResult.error) {
    const trackingLinks = (trackingLinksResult.data ??
      []) as TrackingLinkCollectionRow[];
    totalTrackingLinksCount = trackingLinks.length;
    activeTrackingLinksCount = trackingLinks.filter(
      (item) => item.active !== false && item.archived_at == null
    ).length;
  }

  return (
    <DashboardClient
      handoff={handoff}
      activation={activation}
      totalTrackingLinksCount={totalTrackingLinksCount}
      activeTrackingLinksCount={activeTrackingLinksCount}
      serverWarning={null}
    />
  );
}
