import DashboardClient from "@/components/dashboard/DashboardClient";
import { markDashboardHandoffSeenAction } from "@/app/dashboard/actions";
import { getDashboardHandoffContext } from "@/lib/dashboard/handoff-context";

export default async function DashboardPage() {
  const handoff = await getDashboardHandoffContext();

  if (handoff.shouldShowHandoff && !handoff.firstDashboardSeenAt) {
    try {
      await markDashboardHandoffSeenAction();
    } catch {
      // Keep dashboard rendering even if handoff seen marker fails.
    }
  }

  return <DashboardClient handoff={handoff} />;
}
