import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

function isAuthorized(request: NextRequest): boolean {
  const expectedSecret = process.env.DECISION_EVAL_SECRET?.trim() ?? "";

  if (!expectedSecret) {
    return false;
  }

  const providedSecret = request.headers.get("x-internal-secret")?.trim() ?? "";
  return providedSecret.length > 0 && providedSecret === expectedSecret;
}

function toSafeCount(value: unknown): number {
  const parsed = Number(value ?? 0);

  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return Math.max(0, Math.trunc(parsed));
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase admin client unavailable." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase.rpc("run_decision_experiment_assignment");

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to assign decision experiments." },
      { status: 500 }
    );
  }

  return NextResponse.json({ processed: toSafeCount(data) }, { status: 200 });
}
