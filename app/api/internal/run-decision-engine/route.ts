import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

type StepResult = { name: string; processed: number; ok: boolean };

type RpcName =
  | "run_decision_outcome_evaluation"
  | "run_decision_reinforcement"
  | "run_decision_confidence"
  | "run_recommendation_ranking"
  | "run_recommendation_weight_update"
  | "run_feature_generation"
  | "run_decision_prediction"
  | "run_decision_experiment_assignment"
  | "run_global_decision_stats"
  | "run_policy_update";

const PIPELINE: { name: string; rpc: RpcName }[] = [
  { name: "decision_outcome_evaluation", rpc: "run_decision_outcome_evaluation" },
  { name: "decision_reinforcement", rpc: "run_decision_reinforcement" },
  { name: "decision_confidence", rpc: "run_decision_confidence" },
  { name: "recommendation_ranking", rpc: "run_recommendation_ranking" },
  { name: "recommendation_weight_update", rpc: "run_recommendation_weight_update" },
  { name: "feature_generation", rpc: "run_feature_generation" },
  { name: "decision_prediction", rpc: "run_decision_prediction" },
  { name: "decision_experiment_assignment", rpc: "run_decision_experiment_assignment" },
  { name: "global_decision_stats", rpc: "run_global_decision_stats" },
  { name: "policy_update", rpc: "run_policy_update" },
];

function toSafeCount(value: unknown): number {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.trunc(parsed));
}

export async function POST(request: NextRequest) {
  // Auth via internal secret
  const expectedSecret = process.env.DECISION_EVAL_SECRET?.trim() ?? "";
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "DECISION_EVAL_SECRET is not configured." },
      { status: 500 }
    );
  }

  const incomingSecret = request.headers.get("x-internal-secret")?.trim() ?? "";
  if (!incomingSecret || incomingSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Supabase admin client
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase admin client is not configured." },
      { status: 500 }
    );
  }

  const steps: StepResult[] = [];

  for (const step of PIPELINE) {
    // Execute sequentially; stop on first failure but keep prior steps in response
    const { data, error } = await supabase.rpc(step.rpc);
    if (error) {
      return NextResponse.json(
        {
          steps,
          failedStep: step.name,
          details: error.message ?? String(error),
        },
        { status: 500 }
      );
    }

    steps.push({ name: step.name, processed: toSafeCount(data), ok: true });
  }

  return NextResponse.json({ steps }, { status: 200 });
}
