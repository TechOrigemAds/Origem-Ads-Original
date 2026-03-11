import { createClient } from "@/lib/supabase/server";
import type { PrimaryGoal } from "@/lib/onboarding/types";
import type { IntegrationStatus } from "@/lib/onboarding/integration-types";

export type SetupMode = "assisted" | "guided" | "accelerated";

export type SetupContext = {
  goal: PrimaryGoal | null;
  integrationStatus: IntegrationStatus;
  recommendedMode: SetupMode;
  recommendedActions: string[];
};

function computeMode(integrationStatus: IntegrationStatus): SetupMode {
  if (integrationStatus === "ready") {
    return "accelerated";
  }
  if (integrationStatus === "partial") {
    return "guided";
  }
  return "assisted";
}

function computeActions(
  goal: PrimaryGoal | null,
  integrationStatus: IntegrationStatus
): string[] {
  const actions: string[] = [];

  if (integrationStatus === "not_ready") {
    actions.push("Confirmar acessos e canais principais");
    actions.push("Preparar tracking minimo de pedidos");
    actions.push("Seguir setup assistido antes da sync");
  }

  if (integrationStatus === "partial") {
    actions.push("Completar sinais faltantes de integracao");
    actions.push("Executar sync inicial com confianca moderada");
  }

  if (integrationStatus === "ready") {
    actions.push("Executar sync inicial");
    actions.push("Abrir dashboard com leitura inicial");
  }

  if (goal === "scale_profit") {
    actions.push("Priorizar campanhas com maior retorno");
  }

  if (goal === "increase_sales") {
    actions.push("Priorizar velocidade de ativacao");
  }

  if (goal === "reduce_waste") {
    actions.push("Priorizar reducao de desperdicio em campanhas");
  }

  return actions;
}

export async function getSetupContext(): Promise<SetupContext> {
  const supabase = await createClient();

  const [{ data: goalData }, { data: readinessData }] = await Promise.all([
    supabase.from("business_goals").select("primary_goal").maybeSingle(),
    supabase
      .from("integration_readiness")
      .select("integration_status")
      .maybeSingle(),
  ]);

  const goal = (goalData?.primary_goal ?? null) as PrimaryGoal | null;
  const integrationStatus = (
    readinessData?.integration_status ?? "not_ready"
  ) as IntegrationStatus;

  const recommendedMode = computeMode(integrationStatus);
  const recommendedActions = computeActions(goal, integrationStatus);

  return {
    goal,
    integrationStatus,
    recommendedMode,
    recommendedActions,
  };
}
