import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivationActionType } from "@/lib/dashboard/activation-context";

export type PolicyContextByAction = Record<
  ActivationActionType,
  {
    policyWeight: number;
    isRecommendationEnabled: boolean;
    minConfidenceRequired: number | null;
    minSampleSize: number | null;
  } | null
>;

type PolicyRow = {
  action_type: ActivationActionType;
  policy_weight: number | null;
  is_recommendation_enabled: boolean | null;
  min_confidence_required: number | null;
  min_sample_size: number | null;
};

export async function loadPolicyContext(
  supabase: SupabaseClient,
  actionTypes: ActivationActionType[] = ["scale_campaign", "review_campaign"]
): Promise<PolicyContextByAction> {
  const base: PolicyContextByAction = {
    scale_campaign: null,
    review_campaign: null,
  };

  const { data, error } = await supabase
    .from("decision_policy_engine")
    .select(
      "action_type,policy_weight,is_recommendation_enabled,min_confidence_required,min_sample_size,evaluation_window"
    )
    .eq("evaluation_window", "24h")
    .in("action_type", actionTypes);

  if (error || !data) {
    return base;
  }

  for (const row of data as PolicyRow[]) {
    if (!(row.action_type in base)) {
      continue;
    }

    base[row.action_type] = {
      policyWeight: Number(row.policy_weight ?? 0),
      isRecommendationEnabled: Boolean(row.is_recommendation_enabled),
      minConfidenceRequired: row.min_confidence_required == null ? null : Number(row.min_confidence_required),
      minSampleSize: row.min_sample_size == null ? null : Number(row.min_sample_size),
    };
  }

  return base;
}
