import DashboardClient from "@/components/dashboard/DashboardClient";
import { markDashboardHandoffSeenAction } from "@/app/dashboard/actions";
import { getActivationContext } from "@/lib/dashboard/activation-context";
import { getDashboardHandoffContext } from "@/lib/dashboard/handoff-context";

export default async function DashboardPage() {
  const [handoff, activation] = await Promise.all([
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

  return <DashboardClient handoff={handoff} activation={activation} />;
}
