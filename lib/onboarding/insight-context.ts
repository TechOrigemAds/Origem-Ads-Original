import { createClient } from "@/lib/supabase/server";
import type { PrimaryGoal } from "@/lib/onboarding/types";
import type { IntegrationStatus } from "@/lib/onboarding/integration-types";
import type { SetupMode } from "@/lib/onboarding/setup-context";
import type { ConfidenceLevel } from "@/lib/onboarding/sync-context";

export type InsightContext = {
  goal: PrimaryGoal | null;
  integrationStatus: IntegrationStatus;
  setupMode: SetupMode;
  confidenceLevel: ConfidenceLevel;
  syncStatus: "completed";
  headline: string;
  summary: string;
  nextAction: string;
};

function inferSetupMode(integrationStatus: IntegrationStatus): SetupMode {
  if (integrationStatus === "ready") {
    return "accelerated";
  }

  if (integrationStatus === "partial") {
    return "guided";
  }

  return "assisted";
}

function inferConfidenceLevel(setupMode: SetupMode): ConfidenceLevel {
  if (setupMode === "accelerated") {
    return "high";
  }

  if (setupMode === "guided") {
    return "medium";
  }

  return "low";
}

function buildHeadline(confidence: ConfidenceLevel): string {
  if (confidence === "high") {
    return "Sua operacao ja esta pronta para leitura inicial.";
  }
  if (confidence === "medium") {
    return "Ja existem sinais suficientes para comecar com moderacao.";
  }
  return "O sistema ainda esta protegendo sua leitura contra ruido.";
}

function buildSummary(
  goal: PrimaryGoal | null,
  setupMode: SetupMode,
  integrationStatus: IntegrationStatus,
  confidence: ConfidenceLevel
): string {
  const goalText =
    goal === "scale_profit"
      ? "foco em retorno"
      : goal === "increase_sales"
        ? "foco em crescimento de vendas"
        : goal === "reduce_waste"
          ? "foco em reducao de desperdicio"
          : "foco ainda nao definido";

  return `Seu onboarding terminou com setup ${setupMode}, readiness ${integrationStatus} e confianca ${confidence}, com ${goalText}.`;
}

function buildNextAction(
  goal: PrimaryGoal | null,
  confidence: ConfidenceLevel
): string {
  if (confidence === "high") {
    if (goal === "scale_profit") {
      return "Abra o dashboard e revise campanhas com maior retorno.";
    }
    if (goal === "increase_sales") {
      return "Abra o dashboard e priorize campanhas com maior potencial de volume.";
    }
    if (goal === "reduce_waste") {
      return "Abra o dashboard e revise campanhas com maior desperdicio.";
    }
    return "Abra o dashboard e revise suas primeiras recomendacoes.";
  }

  if (confidence === "medium") {
    return "Abra o dashboard, valide os primeiros sinais e complete integracoes faltantes.";
  }

  return "Conclua o setup minimo e use o dashboard com leitura inicial assistida.";
}

export async function getInsightContext(): Promise<InsightContext> {
  const supabase = await createClient();

  const [{ data: goalData }, { data: readinessData }, { data: setupData }, { data: syncData }] =
    await Promise.all([
      supabase.from("business_goals").select("primary_goal").maybeSingle(),
      supabase.from("integration_readiness").select("integration_status").maybeSingle(),
      supabase.from("onboarding_setups").select("setup_mode").maybeSingle(),
      supabase
        .from("onboarding_sync_runs")
        .select("sync_status, confidence_level")
        .maybeSingle(),
    ]);

  const goal = (goalData?.primary_goal ?? null) as PrimaryGoal | null;
  const integrationStatus = (
    readinessData?.integration_status ?? "not_ready"
  ) as IntegrationStatus;
  const setupMode = (setupData?.setup_mode ??
    inferSetupMode(integrationStatus)) as SetupMode;
  const confidenceLevel = (syncData?.confidence_level ??
    inferConfidenceLevel(setupMode)) as ConfidenceLevel;

  const headline = buildHeadline(confidenceLevel);
  const summary = buildSummary(goal, setupMode, integrationStatus, confidenceLevel);
  const nextAction = buildNextAction(goal, confidenceLevel);

  return {
    goal,
    integrationStatus,
    setupMode,
    confidenceLevel,
    syncStatus: "completed",
    headline,
    summary,
    nextAction,
  };
}
