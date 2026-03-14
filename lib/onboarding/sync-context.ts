import { createClient } from "@/lib/supabase/server";
import type { SetupMode } from "@/lib/onboarding/setup-context";

export type SyncStatus = "queued" | "running" | "completed";
export type ConfidenceLevel = "low" | "medium" | "high";

export type SyncContext = {
  setupMode: SetupMode;
  confidenceLevel: ConfidenceLevel;
  syncSummary: {
    mode: SetupMode;
    confidence: ConfidenceLevel;
    blocks: string[];
  };
};

function mapConfidence(setupMode: SetupMode): ConfidenceLevel {
  if (setupMode === "accelerated") {
    return "high";
  }
  if (setupMode === "guided") {
    return "medium";
  }
  return "low";
}

function buildBlocks(setupMode: SetupMode): string[] {
  if (setupMode === "accelerated") {
    return [
      "Leitura inicial do dashboard",
      "Preparacao do contexto de decisao",
      "Resumo inicial de performance",
    ];
  }

  if (setupMode === "guided") {
    return [
      "Validacao dos sinais disponiveis",
      "Preparacao de sync com confianca moderada",
      "Resumo inicial com contexto parcial",
    ];
  }

  return [
    "Estruturacao dos dados minimos",
    "Preparacao assistida do contexto",
    "Protecao contra leitura precipitada",
  ];
}

export async function getSyncContext(): Promise<SyncContext> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("onboarding_setups")
    .select("setup_mode")
    .maybeSingle();

  const setupMode = (data?.setup_mode ?? "assisted") as SetupMode;
  const confidenceLevel = mapConfidence(setupMode);
  const blocks = buildBlocks(setupMode);

  return {
    setupMode,
    confidenceLevel,
    syncSummary: {
      mode: setupMode,
      confidence: confidenceLevel,
      blocks,
    },
  };
}
