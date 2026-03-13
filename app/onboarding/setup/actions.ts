"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_MODES = new Set(["assisted", "guided", "accelerated"]);

export async function saveSetupAction(formData: FormData) {
  const supabase = await createClient();

  const rawMode = String(formData.get("setup_mode") ?? "assisted")
    .trim()
    .toLowerCase();
  const setup_mode = ALLOWED_MODES.has(rawMode) ? rawMode : "assisted";

  const goal_snapshot = String(formData.get("goal_snapshot") ?? "").trim() || null;
  const integration_status_snapshot =
    String(formData.get("integration_status_snapshot") ?? "").trim() || null;

  const recommendedActionsRaw = String(
    formData.get("recommended_actions_json") ?? "[]"
  );

  let parsedActions: unknown = [];
  try {
    parsedActions = JSON.parse(recommendedActionsRaw);
  } catch {
    parsedActions = [];
  }

  const recommended_actions = Array.isArray(parsedActions) ? parsedActions : [];

  const { error } = await supabase.rpc("save_onboarding_setup", {
    p_setup_mode: setup_mode,
    p_recommended_actions: recommended_actions,
    p_goal_snapshot: goal_snapshot,
    p_integration_status_snapshot: integration_status_snapshot,
  });

  if (error) {
    throw new Error(`save_setup_failed: ${error.message}`);
  }

  redirect("/onboarding/insight");
}
