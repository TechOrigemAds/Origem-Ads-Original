"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { PrimaryGoal } from "@/lib/onboarding/types";

const ALLOWED_GOALS = new Set<PrimaryGoal>(["scale_profit", "increase_sales", "reduce_waste"]);

function parseOptionalNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.replace(",", ".").trim();
  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function saveGoalAction(formData: FormData) {
  const supabase = await createClient();

  const primaryGoalRaw = String(formData.get("primary_goal") ?? "scale_profit").trim().toLowerCase();
  const primary_goal: PrimaryGoal = ALLOWED_GOALS.has(primaryGoalRaw as PrimaryGoal)
    ? (primaryGoalRaw as PrimaryGoal)
    : "scale_profit";

  const baseline_roas = parseOptionalNumber(formData.get("baseline_roas"));
  const target_roas = parseOptionalNumber(formData.get("target_roas"));
  const avg_order_value = parseOptionalNumber(formData.get("avg_order_value"));
  const monthly_ad_spend = parseOptionalNumber(formData.get("monthly_ad_spend"));

  const { error } = await supabase.rpc("save_business_goal", {
    p_primary_goal: primary_goal,
    p_baseline_roas: baseline_roas,
    p_target_roas: target_roas,
    p_avg_order_value: avg_order_value,
    p_monthly_ad_spend: monthly_ad_spend,
  });

  if (error) {
    throw new Error(`save_goal_failed: ${error.message}`);
  }

  redirect("/onboarding/integration");
}
