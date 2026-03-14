"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_CONFIDENCE = new Set(["low", "medium", "high"]);

export async function saveInsightAction(formData: FormData) {
  const supabase = await createClient();

  const headline = String(formData.get("headline") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const next_action = String(formData.get("next_action") ?? "").trim();

  const rawConfidence = String(formData.get("confidence_level") ?? "low")
    .trim()
    .toLowerCase();
  const confidence_level = ALLOWED_CONFIDENCE.has(rawConfidence)
    ? rawConfidence
    : "low";

  const setup_mode_snapshot =
    String(formData.get("setup_mode_snapshot") ?? "").trim() || null;
  const goal_snapshot = String(formData.get("goal_snapshot") ?? "").trim() || null;
  const integration_status_snapshot =
    String(formData.get("integration_status_snapshot") ?? "").trim() || null;
  const sync_status_snapshot =
    String(formData.get("sync_status_snapshot") ?? "").trim() || null;

  const { error } = await supabase.rpc("save_onboarding_insight", {
    p_headline: headline,
    p_summary: summary,
    p_next_action: next_action,
    p_confidence_level: confidence_level,
    p_setup_mode_snapshot: setup_mode_snapshot,
    p_goal_snapshot: goal_snapshot,
    p_integration_status_snapshot: integration_status_snapshot,
    p_sync_status_snapshot: sync_status_snapshot,
  });

  if (error) {
    throw new Error(`save_insight_failed: ${error.message}`);
  }

  redirect("/dashboard");
}
