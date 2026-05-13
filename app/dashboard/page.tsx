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

  // Sem plano ativo, gate aponta para /paywall (entry=preview_blocked) ou /preview.
  // /dashboard nao deve absorver esses casos: respeitar o destino canonico do gate.
  if (destination && destination !== "/dashboard") {
    redirect(destination);
  }

  // A partir daqui: tenant autenticado + plano ativo (hasActiveSubscription === true).
  const [handoff, activation, trackingLinksResult] = await Promise.all([
    getDashboardHandoffContext(),
    getActivationContext(),
    supabase.from("tracking_links").select("active, archived_at"),
  ]);

  let totalTrackingLinksCount: number | null = null;
  let activeTrackingLinksCount: number | null = null;
  let serverWarning: string | null = null;

  if (trackingLinksResult.error) {
    // Conservador: nao desviar tenant pagante por falha de leitura.
    // Sinaliza ausencia de verdade explicitamente e renderiza o dashboard.
    serverWarning =
      "Nao foi possivel verificar suas origens agora. Tente recarregar em instantes.";
  } else {
    const trackingLinks = (trackingLinksResult.data ??
      []) as TrackingLinkCollectionRow[];
    totalTrackingLinksCount = trackingLinks.length;
    activeTrackingLinksCount = trackingLinks.filter(
      (item) => item.active !== false && item.archived_at == null
    ).length;

    // Plano ativo + sem ativacao minima => criar primeira origem.
    if (activeTrackingLinksCount === 0) {
      redirect("/dashboard/tracking-links/new");
    }
  }

  return (
    <DashboardClient
      handoff={handoff}
      activation={activation}
      totalTrackingLinksCount={totalTrackingLinksCount}
      activeTrackingLinksCount={activeTrackingLinksCount}
      serverWarning={serverWarning}
    />
  );
}
