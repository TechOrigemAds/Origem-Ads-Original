"use server";

import { createClient } from "@/lib/supabase/server";

const ALLOWED_EVENT_TYPES = new Set(["shown", "blocked"]);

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

function parseOptionalBoolean(value: FormDataEntryValue | null): boolean | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (["true", "1", "yes"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no"].includes(normalized)) {
    return false;
  }

  return null;
}

function parseOptionalText(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function recordPolicyFeedbackEventAction(formData: FormData): Promise<void> {
  const eventType = parseOptionalText(formData.get("event_type"));

  if (!eventType || !ALLOWED_EVENT_TYPES.has(eventType)) {
    return;
  }

  const actionType = parseOptionalText(formData.get("action_type"));
  const policyWeight = parseOptionalNumber(formData.get("policy_weight"));
  const isRecommendationEnabled = parseOptionalBoolean(formData.get("is_recommendation_enabled"));
  const reason = parseOptionalText(formData.get("reason"));
  const source = parseOptionalText(formData.get("source")) ?? "policy_feedback";

  const supabase = await createClient();

  await supabase.rpc("record_policy_feedback_event", {
    p_action_type: actionType,
    p_event_type: eventType,
    p_policy_weight: policyWeight,
    p_is_recommendation_enabled: isRecommendationEnabled,
    p_reason: reason,
    p_source: source,
  });
}
