"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function markDashboardHandoffSeenAction() {
  const supabase = await createClient();

  const { error } = await supabase.rpc("mark_dashboard_handoff_seen");

  if (error) {
    throw new Error(`mark_dashboard_handoff_seen_failed: ${error.message}`);
  }
}

export async function dismissDashboardHandoffAction() {
  const supabase = await createClient();

  const { error } = await supabase.rpc("dismiss_dashboard_handoff");

  if (error) {
    throw new Error(`dismiss_dashboard_handoff_failed: ${error.message}`);
  }
}

export async function signOutAction() {
  const supabase = await createClient();

  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(`sign_out_failed: ${error.message}`);
  }

  redirect("/login");
}

const ALLOWED_ACTIVATION_ACTIONS = new Set([
  "scale_campaign",
  "review_campaign",
]);

function parseOptionalNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function recordActivationActionAction(formData: FormData) {
  const supabase = await createClient();

  const adId = String(formData.get("ad_id") ?? "").trim();
  const campaignId = String(formData.get("campaign_id") ?? "").trim();
  const actionType = String(formData.get("action_type") ?? "")
    .trim()
    .toLowerCase();
  const goal = String(formData.get("goal_snapshot") ?? "").trim();
  const confidence = String(formData.get("confidence_snapshot") ?? "").trim();
  const recommendation = String(formData.get("recommendation") ?? "").trim();
  const revenueSnapshot = parseOptionalNumber(formData.get("revenue_snapshot"));
  const spendSnapshot = parseOptionalNumber(formData.get("spend_snapshot"));
  const roasSnapshot = parseOptionalNumber(formData.get("roas_snapshot"));
  const profitSnapshot = parseOptionalNumber(formData.get("profit_snapshot"));

  if (!ALLOWED_ACTIVATION_ACTIONS.has(actionType)) {
    throw new Error("record_activation_action_failed: invalid_action_type");
  }

  const { error } = await supabase.rpc("record_activation_action", {
    p_ad_id: adId || null,
    p_campaign_id: campaignId || null,
    p_action_type: actionType,
    p_goal_snapshot: goal || null,
    p_confidence_snapshot: confidence || null,
  });

  if (error) {
    throw new Error(`record_activation_action_failed: ${error.message}`);
  }

  const contextSnapshot = {
    ad_id: adId || null,
    campaign_id: campaignId || null,
    goal_snapshot: goal || null,
    confidence_snapshot: confidence || null,
    source: "activation_card",
  };

  const { error: memoryError } = await supabase.rpc("record_decision_memory", {
    p_ad_id: adId || null,
    p_campaign_id: campaignId || null,
    p_recommendation: recommendation || null,
    p_action_type: actionType,
    p_goal_snapshot: goal || null,
    p_confidence_snapshot: confidence || null,
    p_context_snapshot: contextSnapshot,
  });

  if (memoryError) {
    throw new Error(`record_decision_memory_failed: ${memoryError.message}`);
  }

  const { error: outcomeError } = await supabase.rpc("record_decision_outcome", {
    p_ad_id: adId || null,
    p_campaign_id: campaignId || null,
    p_action_type: actionType,
    p_recommendation: recommendation || null,
    p_goal_snapshot: goal || null,
    p_confidence_snapshot: confidence || null,
    p_revenue_snapshot: revenueSnapshot,
    p_spend_snapshot: spendSnapshot,
    p_roas_snapshot: roasSnapshot,
    p_profit_snapshot: profitSnapshot,
    p_source: "activation_card",
  });

  if (outcomeError) {
    throw new Error(`record_decision_outcome_failed: ${outcomeError.message}`);
  }
}