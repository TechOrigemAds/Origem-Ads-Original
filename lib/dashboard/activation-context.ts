export type ActivationActionType = "scale_campaign" | "review_campaign";

export type ActivationCandidate = {
  actionType: ActivationActionType;
  ad_id: string;
  campaign_id: string;
  revenue: number;
  spend: number;
  roas: number;
  profit: number;
  recommendation: string;
  explanation?: string;
  reasons?: string[];
  ctaLabel?: string;
  ctaEnabled?: boolean;
  freshnessLabel?: string | null;
  confidence?: "high" | "medium" | "low" | null;
};

export type ActivationPolicyByAction = Record<
  ActivationActionType,
  {
    isRecommendationEnabled: boolean;
    minConfidenceRequired: number | null;
    minSampleSize: number | null;
  } | null
>;

export type PolicyStatusTone = "positive" | "warning" | "neutral";

export type ActivationContext = {
  candidates: ActivationCandidate[];
  selectedCandidate: ActivationCandidate | null;
  blockedCandidate: ActivationCandidate | null;
  hasRecommendation: boolean;
  emptyStateReason: string | null;
  policyStatusLabel: string | null;
  policyStatusTone: PolicyStatusTone | null;
  policyCriteriaLabel: string | null;
};

function getRecommendationReasons(actionType: ActivationActionType): string[] {
  if (actionType === "scale_campaign") {
    return ["bom retorno recente", "policy favorável", "potencial de escala"];
  }

  if (actionType === "review_campaign") {
    return ["risco antes de escalar", "precisa revisão", "sinal inconclusivo"];
  }

  return ["policy atual", "decisão automática"];
}

function getRecommendationCtaState(actionType: ActivationActionType): { ctaLabel: string; ctaEnabled: boolean } {
  if (actionType === "scale_campaign") {
    return { ctaLabel: "Aplicar recomendação", ctaEnabled: true };
  }

  if (actionType === "review_campaign") {
    return { ctaLabel: "Revisar recomendação", ctaEnabled: true };
  }

  return { ctaLabel: "Sem ação disponível", ctaEnabled: false };
}

function getRecommendationExplanation(actionType: ActivationActionType): string {
  if (actionType === "scale_campaign") {
    return "Escolhida por combinar retorno recente e policy favorável.";
  }

  if (actionType === "review_campaign") {
    return "Escolhida para reduzir risco antes de escalar.";
  }

  return "Escolhida pela policy atual do motor de decisão.";
}

type AdRow = {
  ad_id: string;
  campaign_id: string;
  spend: number;
  revenue: number;
  profit: number;
  roas: number;
};

type InsightRow = {
  ad_id: string;
  radar_zone: string;
  decision: string;
  confidence_score?: number | null;
};

function resolveConfidenceBucket(score: number | null | undefined): "high" | "medium" | "low" | null {
  if (typeof score !== "number" || Number.isNaN(score)) {
    return null;
  }

  if (score >= 0.8) {
    return "high";
  }

  if (score >= 0.5 && score < 0.8) {
    return "medium";
  }

  if (score > 0 && score < 0.5) {
    return "low";
  }

  return null;
}

function normalizeRecommendation(decision?: string): string {
  if (!decision || decision.trim().length === 0) {
    return "Revisar campanha";
  }

  return decision;
}

function isPolicyEnabledForAction(
  actionType: ActivationActionType,
  policyByAction?: ActivationPolicyByAction
): boolean {
  if (!policyByAction) {
    return true;
  }

  const policy = policyByAction[actionType];
  if (!policy) {
    return true;
  }

  return policy.isRecommendationEnabled;
}

function isStructurallyValidCandidate(candidate: ActivationCandidate): boolean {
  const hasValidActionType = candidate.actionType === "scale_campaign" || candidate.actionType === "review_campaign";
  return hasValidActionType && candidate.ad_id.trim().length > 0 && candidate.campaign_id.trim().length > 0;
}

function isUsableCandidate(candidate: ActivationCandidate): boolean {
  return isStructurallyValidCandidate(candidate);
}

function resolveSelectedCandidate(
  candidates: ActivationCandidate[],
  policyByAction?: ActivationPolicyByAction
): ActivationCandidate | null {
  const scaleCandidate = candidates.find((candidate) => candidate.actionType === "scale_campaign");
  if (scaleCandidate && isUsableCandidate(scaleCandidate) && isPolicyEnabledForAction(scaleCandidate.actionType, policyByAction)) {
    return scaleCandidate;
  }

  const reviewCandidate = candidates.find((candidate) => candidate.actionType === "review_campaign");
  if (reviewCandidate && isUsableCandidate(reviewCandidate) && isPolicyEnabledForAction(reviewCandidate.actionType, policyByAction)) {
    return reviewCandidate;
  }

  return null;
}

function resolveBlockedCandidate(
  candidates: ActivationCandidate[],
  policyByAction?: ActivationPolicyByAction
): ActivationCandidate | null {
  const scaleCandidate = candidates.find((candidate) => candidate.actionType === "scale_campaign");
  if (scaleCandidate && isUsableCandidate(scaleCandidate) && !isPolicyEnabledForAction(scaleCandidate.actionType, policyByAction)) {
    return scaleCandidate;
  }

  const reviewCandidate = candidates.find((candidate) => candidate.actionType === "review_campaign");
  if (reviewCandidate && isUsableCandidate(reviewCandidate) && !isPolicyEnabledForAction(reviewCandidate.actionType, policyByAction)) {
    return reviewCandidate;
  }

  return null;
}

function resolvePolicyStatus(
  selectedCandidate: ActivationCandidate | null,
  blockedCandidate: ActivationCandidate | null
): { policyStatusLabel: string | null; policyStatusTone: PolicyStatusTone | null } {
  if (selectedCandidate) {
    return {
      policyStatusLabel: "Policy liberou esta ação.",
      policyStatusTone: "positive",
    };
  }

  if (blockedCandidate) {
    return {
      policyStatusLabel: "Policy atual bloqueou a automação.",
      policyStatusTone: "warning",
    };
  }

  return {
    policyStatusLabel: "Aguardando sinal mínimo para liberar ação.",
    policyStatusTone: "neutral",
  };
}


function resolvePolicyCriteriaLabel(
  selectedCandidate: ActivationCandidate | null,
  blockedCandidate: ActivationCandidate | null,
  policyByAction?: ActivationPolicyByAction
): string | null {
  const targetCandidate = selectedCandidate ?? blockedCandidate;

  if (!targetCandidate || !policyByAction) {
    return null;
  }

  const policy = policyByAction[targetCandidate.actionType];

  if (!policy) {
    return null;
  }

  const { minConfidenceRequired, minSampleSize } = policy;

  if (minConfidenceRequired == null || minSampleSize == null) {
    return null;
  }

  const confidencePercent = minConfidenceRequired >= 0 && minConfidenceRequired <= 1
    ? Math.round(minConfidenceRequired * 100)
    : Math.round(minConfidenceRequired);

  return `Critérios atuais: confiança mín. ${confidencePercent}% · amostra mín. ${Math.round(minSampleSize)}`;
}

function resolveEmptyStateReason(selectedCandidate: ActivationCandidate | null, blockedCandidate: ActivationCandidate | null): string | null {
  if (selectedCandidate) {
    return null;
  }

  if (blockedCandidate) {
    return "A policy atual ainda não liberou uma ação automática.";
  }

  return "Ainda não há sinal suficiente para recomendar uma ação.";
}

export function buildActivationCandidates(
  ads: AdRow[],
  insights: InsightRow[],
  policyByAction?: ActivationPolicyByAction
): ActivationContext {
  const adById = new Map(ads.map((ad) => [ad.ad_id, ad]));

  const scaleInsights = insights.filter((insight) => insight.radar_zone === "scale_opportunity");
  const reviewInsights = insights.filter((insight) =>
    ["money_leak", "losing_money", "keep_watching"].includes(insight.radar_zone)
  );

  const scaleCandidate = scaleInsights
    .map((insight) => ({ insight, ad: adById.get(insight.ad_id) }))
    .filter((row): row is { insight: InsightRow; ad: AdRow } => Boolean(row.ad))
    .sort((a, b) => b.ad.roas - a.ad.roas)[0];

  const reviewCandidate = reviewInsights
    .map((insight) => ({ insight, ad: adById.get(insight.ad_id) }))
    .filter((row): row is { insight: InsightRow; ad: AdRow } => Boolean(row.ad))
    .sort((a, b) => a.ad.profit - b.ad.profit)[0];

  const candidates: ActivationCandidate[] = [];

  if (scaleCandidate) {
    const scaleCtaState = getRecommendationCtaState("scale_campaign");

    candidates.push({
      actionType: "scale_campaign",
      ad_id: scaleCandidate.ad.ad_id,
      campaign_id: scaleCandidate.ad.campaign_id,
      revenue: scaleCandidate.ad.revenue,
      spend: scaleCandidate.ad.spend,
      roas: scaleCandidate.ad.roas,
      profit: scaleCandidate.ad.profit,
      recommendation: normalizeRecommendation(scaleCandidate.insight.decision),
      explanation: getRecommendationExplanation("scale_campaign"),
      reasons: getRecommendationReasons("scale_campaign").slice(0, 3),
      ctaLabel: scaleCtaState.ctaLabel,
      ctaEnabled: scaleCtaState.ctaEnabled,
      freshnessLabel: "Atualizado agora",
      confidence: resolveConfidenceBucket(scaleCandidate.insight.confidence_score),
    });
  }

  if (reviewCandidate) {
    const reviewCtaState = getRecommendationCtaState("review_campaign");

    candidates.push({
      actionType: "review_campaign",
      ad_id: reviewCandidate.ad.ad_id,
      campaign_id: reviewCandidate.ad.campaign_id,
      revenue: reviewCandidate.ad.revenue,
      spend: reviewCandidate.ad.spend,
      roas: reviewCandidate.ad.roas,
      profit: reviewCandidate.ad.profit,
      recommendation: normalizeRecommendation(reviewCandidate.insight.decision),
      explanation: getRecommendationExplanation("review_campaign"),
      reasons: getRecommendationReasons("review_campaign").slice(0, 3),
      ctaLabel: reviewCtaState.ctaLabel,
      ctaEnabled: reviewCtaState.ctaEnabled,
      freshnessLabel: "Atualizado agora",
      confidence: resolveConfidenceBucket(reviewCandidate.insight.confidence_score),
    });
  }

  const selectedCandidate = resolveSelectedCandidate(candidates, policyByAction);
  const blockedCandidate = selectedCandidate ? null : resolveBlockedCandidate(candidates, policyByAction);

  const policyStatus = resolvePolicyStatus(selectedCandidate, blockedCandidate);

  return {
    candidates,
    selectedCandidate,
    blockedCandidate,
    hasRecommendation: selectedCandidate !== null,
    emptyStateReason: resolveEmptyStateReason(selectedCandidate, blockedCandidate),
    policyStatusLabel: policyStatus.policyStatusLabel,
    policyStatusTone: policyStatus.policyStatusTone,
    policyCriteriaLabel: resolvePolicyCriteriaLabel(selectedCandidate, blockedCandidate, policyByAction),
  };
}
