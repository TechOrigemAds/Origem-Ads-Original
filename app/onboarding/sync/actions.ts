"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

const ALLOWED_MODES = new Set(["assisted", "guided", "accelerated"]);
const ALLOWED_CONFIDENCE = new Set(["low", "medium", "high"]);

export async function startSyncAction(formData: FormData) {
  const supabase = await createClient();

  const rawMode = String(formData.get("sync_mode") ?? "assisted")
    .trim()
    .toLowerCase();
  const rawConfidence = String(formData.get("confidence_level") ?? "low")
    .trim()
    .toLowerCase();

  const sync_mode = ALLOWED_MODES.has(rawMode) ? rawMode : "assisted";
  const confidence_level = ALLOWED_CONFIDENCE.has(rawConfidence)
    ? rawConfidence
    : "low";

  const syncSummaryRaw = String(formData.get("sync_summary_json") ?? "{}");

  let parsedSummary: unknown = {};
  try {
    parsedSummary = JSON.parse(syncSummaryRaw);
  } catch {
    parsedSummary = {};
  }

  const sync_summary =
    parsedSummary &&
    typeof parsedSummary === "object" &&
    !Array.isArray(parsedSummary)
      ? parsedSummary
      : {};

  const { error } = await supabase.rpc("start_onboarding_sync", {
    p_sync_mode: sync_mode,
    p_confidence_level: confidence_level,
    p_sync_summary: sync_summary,
  });

  if (error) {
    throw new Error(`start_sync_failed: ${error.message}`);
  }

  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpreview");
  }

  if (flowGate.decision) {
    redirect(flowGate.decision.destination);
  }

  redirect("/paywall?entry=preview_blocked");
}
