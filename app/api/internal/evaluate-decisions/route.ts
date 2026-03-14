import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

function toSafeCount(value: unknown): number {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.max(0, Math.trunc(parsed));
}

export async function POST(request: NextRequest) {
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

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase admin client is not configured." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase.rpc("run_decision_outcome_evaluation");

  if (error) {
    return NextResponse.json(
      { error: "run_decision_outcome_evaluation_failed", details: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ evaluated: toSafeCount(data) }, { status: 200 });
}
