import { createHash } from "crypto";
import { headers } from "next/headers";
import {
  loadInsightContextForTenant,
  type InsightComparisonReason,
} from "@/lib/onboarding/insight-context";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

type TenantCandidate = {
  tenant_id?: string | null;
  id?: string | null;
};

type TrackingLinkSignalRow = {
  phone_number?: string | null;
  destination_url?: string | null;
  ad_account_id?: string | null;
};

type AdAccountSignalRow = {
  external_account_id?: string | null;
  account_id?: string | null;
  platform?: string | null;
  provider?: string | null;
};

export type PreviewSignalSet = {
  tenantId: string;
  adAccountSignals: string[];
  phoneSignals: string[];
  domainSignals: string[];
};

export type PreviewBusinessKeyResult = {
  previewBusinessKey: string;
  axis: "ad_account" | "phone" | "domain" | "tenant";
  signalsUsed: string[];
};

type PreviewStateRow = {
  preview_consumed_at?: string | null;
  preview_block_reason?: string | null;
  preview_started_at?: string | null;
  source_fingerprint?: string | null;
};

export type PreviewEligibilityState = {
  status: "eligible" | "blocked";
  previewBusinessKey: string;
  blockReason: string | null;
};

export type PreviewEligibilityResult = {
  status: "eligible" | "blocked" | "unauthorized" | "forbidden" | "error";
  tenantId: string | null;
  previewBusinessKey: string | null;
  blockReason: string | null;
  sourceFingerprint: string | null;
  signalsUsed: string[];
  axis: "ad_account" | "phone" | "domain" | "tenant" | null;
  error: string | null;
  comparisonReady: boolean;
  comparisonReason: InsightComparisonReason | null;
  partialPreviewReady: boolean;
  previewMode: "none" | "partial" | "full";
  partialSignals: {
    trackingLinksCount: number;
    trackingSessionsCount: number;
    clickEventsCount: number;
    conversationsCount: number;
    salesCount: number;
    attributionResultsCount: number;
    originsWithCommercialSignalCount: number;
  };
  partialBlockReason:
    | "insufficient_tracking_links"
    | "no_initial_signals"
    | "unavailable"
    | null;
};

export const PREVIEW_BLOCK_REASONS = {
  consumed: "preview_consumed",
  fingerprintReuse: "fingerprint_reuse",
} as const;

type SubscriptionStateRow = {
  active?: boolean | null;
};

export type OfficialFlowDecision = {
  destination: "/preview" | "/paywall?entry=preview_blocked" | "/dashboard";
  reason:
    | "eligible_preview"
    | "blocked_preview"
    | "active_subscription"
    | "conservative_block";
};

export type OfficialFlowGateResult = PreviewEligibilityResult & {
  hasActiveSubscription: boolean;
  decision: OfficialFlowDecision | null;
};

function toTrimmedLower(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

function normalizePhone(value: string | null | undefined): string | null {
  if (!value) return null;
  let digits = value.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  if (digits.length < 12 || digits.length > 13) {
    return null;
  }

  return digits;
}

function normalizeDomain(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return host || null;
  } catch {
    return null;
  }
}

function uniqueSorted(values: Array<string | null | undefined>): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value)))).sort();
}

function hashSignalBlock(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

async function buildSourceFingerprint(explicitFingerprint?: string | null): Promise<string | null> {
  const requestHeaders = await headers();
  const explicit = toTrimmedLower(explicitFingerprint);
  const userAgent = toTrimmedLower(requestHeaders.get("user-agent"));
  const acceptLanguage = toTrimmedLower(requestHeaders.get("accept-language"));
  const platform = toTrimmedLower(requestHeaders.get("sec-ch-ua-platform"));

  const parts = uniqueSorted([explicit, userAgent, acceptLanguage, platform]);
  if (parts.length === 0) {
    return null;
  }

  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 40);
}

export function buildPreviewBusinessKey(signals: PreviewSignalSet): PreviewBusinessKeyResult {
  const adSignals = uniqueSorted(signals.adAccountSignals.map(toTrimmedLower));
  const phoneSignals = uniqueSorted(signals.phoneSignals.map(normalizePhone));
  const domainSignals = uniqueSorted(signals.domainSignals.map(normalizeDomain));

  let axis: PreviewBusinessKeyResult["axis"] = "tenant";
  let signalsUsed: string[] = [`tenant:${signals.tenantId}`];

  if (adSignals.length > 0) {
    axis = "ad_account";
    signalsUsed = adSignals.map((value) => `ad_account:${value}`);
  } else if (phoneSignals.length > 0) {
    axis = "phone";
    signalsUsed = phoneSignals.map((value) => `phone:${value}`);
  } else if (domainSignals.length > 0) {
    axis = "domain";
    signalsUsed = domainSignals.map((value) => `domain:${value}`);
  }

  const signalBlock = signalsUsed.join("|");
  const digest = hashSignalBlock(signalBlock);
  const previewBusinessKey = `v1|tenant:${signals.tenantId}|axis:${axis}|sig:${digest}`;

  return {
    previewBusinessKey,
    axis,
    signalsUsed,
  };
}

export function derivePreviewEligibilityFromRow(params: {
  previewBusinessKey: string;
  existingState: PreviewStateRow | null;
  suspiciousFingerprintReuse?: boolean;
}): PreviewEligibilityState {
  const blockReason = resolvePreviewBlockReason({
    previewConsumedAt: params.existingState?.preview_consumed_at ?? null,
    storedBlockReason: params.existingState?.preview_block_reason ?? null,
    suspiciousFingerprintReuse: params.suspiciousFingerprintReuse === true,
  });

  if (blockReason) {
    return {
      status: "blocked",
      previewBusinessKey: params.previewBusinessKey,
      blockReason,
    };
  }

  return {
    status: "eligible",
    previewBusinessKey: params.previewBusinessKey,
    blockReason: null,
  };
}

export function resolvePreviewBlockReason(params: {
  previewConsumedAt: string | null;
  storedBlockReason: string | null;
  suspiciousFingerprintReuse: boolean;
}): string | null {
  const stored = toTrimmedLower(params.storedBlockReason);

  if (params.previewConsumedAt) {
    return stored || PREVIEW_BLOCK_REASONS.consumed;
  }

  if (params.suspiciousFingerprintReuse) {
    return PREVIEW_BLOCK_REASONS.fingerprintReuse;
  }

  return null;
}

async function resolveTenantIdForCurrentUser(): Promise<{
  tenantId: string | null;
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { tenantId: null, error: "unauthorized" };
  }

  const profileQuery = supabase
    .from("users_profile")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  const ownerQuery = supabase
    .from("tenants")
    .select("id")
    .eq("owner_id", user.id)
    .limit(1)
    .maybeSingle();

  const memberQuery = supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  const legacyQuery = supabase
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  const [profileResult, ownerResult, memberResult, legacyResult] = await Promise.all([
    profileQuery,
    ownerQuery,
    memberQuery,
    legacyQuery,
  ]);

  if (profileResult.error || ownerResult.error || memberResult.error || legacyResult.error) {
    return { tenantId: null, error: "tenant_resolution_failed" };
  }

  const profileTenantId = (profileResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (profileTenantId) return { tenantId: profileTenantId, error: null };

  const ownerTenantId = (ownerResult.data as TenantCandidate | null)?.id ?? null;
  if (ownerTenantId) return { tenantId: ownerTenantId, error: null };

  const memberTenantId = (memberResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (memberTenantId) return { tenantId: memberTenantId, error: null };

  const legacyTenantId = (legacyResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (legacyTenantId) return { tenantId: legacyTenantId, error: null };

  return { tenantId: null, error: "forbidden" };
}

async function loadPreviewSignals(
  tenantId: string,
  params?: { useAdminClient?: boolean }
): Promise<PreviewSignalSet> {
  const supabase = params?.useAdminClient ? getSupabaseAdminClient() : await createClient();
  if (!supabase) {
    return {
      tenantId,
      adAccountSignals: [],
      phoneSignals: [],
      domainSignals: [],
    };
  }

  const trackingLinksQuery = supabase
    .from("tracking_links")
    .select("phone_number,destination_url,ad_account_id")
    .eq("tenant_id", tenantId)
    .limit(200);

  const adAccountsQuery = supabase
    .from("ad_accounts")
    .select("external_account_id,account_id,platform,provider")
    .eq("tenant_id", tenantId)
    .limit(100);

  const [trackingLinksResult, adAccountsResult] = await Promise.all([
    trackingLinksQuery,
    adAccountsQuery,
  ]);

  const trackingRows = (trackingLinksResult.data ?? []) as TrackingLinkSignalRow[];
  const adRows = (adAccountsResult.data ?? []) as AdAccountSignalRow[];

  const adAccountSignals = uniqueSorted([
    ...trackingRows.map((row) => toTrimmedLower(row.ad_account_id)),
    ...adRows.map((row) => toTrimmedLower(row.external_account_id)),
    ...adRows.map((row) => toTrimmedLower(row.account_id)),
  ]);

  const phoneSignals = uniqueSorted(trackingRows.map((row) => normalizePhone(row.phone_number)));

  const domainSignals = uniqueSorted(
    trackingRows.map((row) => normalizeDomain(row.destination_url))
  );

  return {
    tenantId,
    adAccountSignals,
    phoneSignals,
    domainSignals,
  };
}

async function hasActiveSubscriptionForTenant(
  tenantId: string,
  params?: { useAdminClient?: boolean }
): Promise<boolean> {
  const supabase = params?.useAdminClient ? getSupabaseAdminClient() : await createClient();
  if (!supabase) {
    return false;
  }
  const { data, error } = await supabase
    .from("subscriptions")
    .select("active")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return false;
  const row = (data ?? null) as SubscriptionStateRow | null;
  return row?.active === true;
}

async function hasConsumedPreviewByFingerprint(params: {
  sourceFingerprint: string;
  currentPreviewBusinessKey: string;
}): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return false;
  }

  const { data, error } = await admin
    .from("preview_state")
    .select("preview_business_key")
    .eq("source_fingerprint", params.sourceFingerprint)
    .not("preview_consumed_at", "is", null)
    .neq("preview_business_key", params.currentPreviewBusinessKey)
    .limit(1)
    .maybeSingle();

  if (error) {
    return false;
  }

  return Boolean((data as { preview_business_key?: string | null } | null)?.preview_business_key);
}

async function persistPreviewAuditState(params: {
  tenantId: string;
  previewBusinessKey: string;
  sourceFingerprint: string | null;
  blockReason: string | null;
  existingState: PreviewStateRow | null;
  isEligible: boolean;
  useAdminClient?: boolean;
}): Promise<void> {
  const supabase = params.useAdminClient ? getSupabaseAdminClient() : await createClient();
  if (!supabase) {
    return;
  }
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = {
    tenant_id: params.tenantId,
    preview_business_key: params.previewBusinessKey,
  };

  if (params.sourceFingerprint) {
    payload.source_fingerprint = params.sourceFingerprint;
  }

  const hasStarted = Boolean(params.existingState?.preview_started_at);
  if (params.isEligible && !hasStarted) {
    payload.preview_started_at = nowIso;
  }

  const hasBlockReason = Boolean(toTrimmedLower(params.existingState?.preview_block_reason));
  if (params.blockReason && !hasBlockReason) {
    payload.preview_block_reason = params.blockReason;
  }

  await supabase.from("preview_state").upsert(payload, {
    onConflict: "tenant_id,preview_business_key",
  });
}

async function loadComparisonStateForTenant(tenantId: string): Promise<{
  comparisonReady: boolean;
  comparisonReason: InsightComparisonReason | null;
}> {
  try {
    const insight = await loadInsightContextForTenant(tenantId);
    return {
      comparisonReady: insight.meaningfulComparisonReady,
      comparisonReason: insight.comparisonReason,
    };
  } catch {
    return {
      comparisonReady: false,
      comparisonReason: null,
    };
  }
}

async function loadPartialPreviewStateForTenant(
  tenantId: string,
  params?: { useAdminClient?: boolean }
): Promise<{
  partialPreviewReady: boolean;
  partialSignals: {
    trackingLinksCount: number;
    trackingSessionsCount: number;
    clickEventsCount: number;
    conversationsCount: number;
    salesCount: number;
    attributionResultsCount: number;
    originsWithCommercialSignalCount: number;
  };
  partialBlockReason:
    | "insufficient_tracking_links"
    | "no_initial_signals"
    | "unavailable"
    | null;
}> {
  const supabase = params?.useAdminClient ? getSupabaseAdminClient() : await createClient();
  if (!supabase) {
    return {
      partialPreviewReady: false,
      partialSignals: {
        trackingLinksCount: 0,
        trackingSessionsCount: 0,
        clickEventsCount: 0,
        conversationsCount: 0,
        salesCount: 0,
        attributionResultsCount: 0,
        originsWithCommercialSignalCount: 0,
      },
      partialBlockReason: "unavailable",
    };
  }

  const [
    trackingLinksResult,
    trackingSessionsResult,
    clickEventsResult,
    conversationsResult,
    salesResult,
    attributionResultsResult,
    signalResult,
  ] = await Promise.all([
    supabase
      .from("tracking_links")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("tracking_sessions")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("click_events")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("conversation_events")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("tenant_id", tenantId),
    supabase
      .from("attribution_results")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("ad_profit_radar")
      .select("ad_id")
      .eq("tenant_id", tenantId)
      .or("spend.gt.0,revenue_7d.gt.0,conversions_7d.gt.0")
      .limit(1),
  ]);

  const trackingLinksCount = trackingLinksResult.count ?? 0;
  const trackingSessionsCount = trackingSessionsResult.count ?? 0;
  const clickEventsCount = clickEventsResult.count ?? 0;
  const conversationsCount = conversationsResult.count ?? 0;
  const salesCount = salesResult.count ?? 0;
  const attributionResultsCount = attributionResultsResult.count ?? 0;
  const originsWithCommercialSignalCount = signalResult.error ? 0 : (signalResult.data ?? []).length;

  const hasMinimumLinks = trackingLinksCount >= 2;
  const hasInitialSignal =
    conversationsCount > 0 || salesCount > 0 || originsWithCommercialSignalCount > 0;
  const partialPreviewReady = hasMinimumLinks && hasInitialSignal;

  const partialBlockReason = !hasMinimumLinks
    ? "insufficient_tracking_links"
    : !hasInitialSignal
      ? "no_initial_signals"
      : null;

  return {
    partialPreviewReady,
    partialSignals: {
      trackingLinksCount,
      trackingSessionsCount,
      clickEventsCount,
      conversationsCount,
      salesCount,
      attributionResultsCount,
      originsWithCommercialSignalCount,
    },
    partialBlockReason,
  };
}

function resolvePreviewMode(params: {
  comparisonReady: boolean;
  partialPreviewReady: boolean;
}): "none" | "partial" | "full" {
  if (params.comparisonReady) {
    return "full";
  }
  if (params.partialPreviewReady) {
    return "partial";
  }
  return "none";
}

async function evaluatePreviewEligibilityForTenant(params: {
  tenantId: string;
  sourceFingerprint?: string | null;
  useRequestHeadersForFingerprint?: boolean;
  useAdminClient?: boolean;
}): Promise<PreviewEligibilityResult> {
  const sourceFingerprint = params.useRequestHeadersForFingerprint
    ? await buildSourceFingerprint(params.sourceFingerprint ?? null)
    : params.sourceFingerprint?.trim() || null;

  try {
    const tenantId = params.tenantId;
    const signals = await loadPreviewSignals(tenantId, {
      useAdminClient: params.useAdminClient,
    });
    const keyResult = buildPreviewBusinessKey(signals);
    const supabase = params.useAdminClient ? getSupabaseAdminClient() : await createClient();
    if (!supabase) {
      return {
        status: "error",
        tenantId,
        previewBusinessKey: keyResult.previewBusinessKey,
        blockReason: null,
        sourceFingerprint,
        signalsUsed: keyResult.signalsUsed,
        axis: keyResult.axis,
        error: "supabase_client_unavailable",
        comparisonReady: false,
        comparisonReason: null,
        partialPreviewReady: false,
        previewMode: "none",
        partialSignals: {
          trackingLinksCount: 0,
          trackingSessionsCount: 0,
          clickEventsCount: 0,
          conversationsCount: 0,
          salesCount: 0,
          attributionResultsCount: 0,
          originsWithCommercialSignalCount: 0,
        },
        partialBlockReason: "unavailable",
      };
    }

    const { data, error } = await supabase
      .from("preview_state")
      .select("preview_consumed_at,preview_block_reason,preview_started_at,source_fingerprint")
      .eq("tenant_id", tenantId)
      .eq("preview_business_key", keyResult.previewBusinessKey)
      .maybeSingle();

    if (error) {
      return {
        status: "error",
        tenantId,
        previewBusinessKey: keyResult.previewBusinessKey,
        blockReason: null,
        sourceFingerprint,
        signalsUsed: keyResult.signalsUsed,
        axis: keyResult.axis,
        error: error.message,
        comparisonReady: false,
        comparisonReason: null,
        partialPreviewReady: false,
        previewMode: "none",
        partialSignals: {
          trackingLinksCount: 0,
          trackingSessionsCount: 0,
          clickEventsCount: 0,
          conversationsCount: 0,
          salesCount: 0,
          attributionResultsCount: 0,
          originsWithCommercialSignalCount: 0,
        },
        partialBlockReason: "unavailable",
      };
    }

    let suspiciousFingerprintReuse = false;
    if (sourceFingerprint && keyResult.axis === "tenant") {
      suspiciousFingerprintReuse = await hasConsumedPreviewByFingerprint({
        sourceFingerprint,
        currentPreviewBusinessKey: keyResult.previewBusinessKey,
      });
    }

    const derived = derivePreviewEligibilityFromRow({
      previewBusinessKey: keyResult.previewBusinessKey,
      existingState: (data ?? null) as PreviewStateRow | null,
      suspiciousFingerprintReuse,
    });

    await persistPreviewAuditState({
      tenantId,
      previewBusinessKey: keyResult.previewBusinessKey,
      sourceFingerprint,
      blockReason: derived.blockReason,
      existingState: (data ?? null) as PreviewStateRow | null,
      isEligible: derived.status === "eligible",
      useAdminClient: params.useAdminClient,
    }).catch(() => null);

    return {
      status: derived.status,
      tenantId,
      previewBusinessKey: derived.previewBusinessKey,
      blockReason: derived.blockReason,
      sourceFingerprint,
      signalsUsed: keyResult.signalsUsed,
      axis: keyResult.axis,
      error: null,
      comparisonReady: false,
      comparisonReason: null,
      partialPreviewReady: false,
      previewMode: "none",
      partialSignals: {
        trackingLinksCount: 0,
        trackingSessionsCount: 0,
        clickEventsCount: 0,
        conversationsCount: 0,
        salesCount: 0,
        attributionResultsCount: 0,
        originsWithCommercialSignalCount: 0,
      },
      partialBlockReason: "unavailable",
    };
  } catch (error) {
    return {
      status: "error",
      tenantId: params.tenantId,
      previewBusinessKey: null,
      blockReason: null,
      sourceFingerprint,
      signalsUsed: [],
      axis: null,
      error: error instanceof Error ? error.message : "preview_eligibility_failed",
      comparisonReady: false,
      comparisonReason: null,
      partialPreviewReady: false,
      previewMode: "none",
      partialSignals: {
        trackingLinksCount: 0,
        trackingSessionsCount: 0,
        clickEventsCount: 0,
        conversationsCount: 0,
        salesCount: 0,
        attributionResultsCount: 0,
        originsWithCommercialSignalCount: 0,
      },
      partialBlockReason: "unavailable",
    };
  }
}

export function resolveOfficialFlowDecision(params: {
  hasActiveSubscription: boolean;
  previewStatus: PreviewEligibilityResult["status"];
}): OfficialFlowDecision {
  if (params.hasActiveSubscription) {
    return {
      destination: "/dashboard",
      reason: "active_subscription",
    };
  }

  if (params.previewStatus === "eligible") {
    return {
      destination: "/preview",
      reason: "eligible_preview",
    };
  }

  if (params.previewStatus === "blocked") {
    return {
      destination: "/paywall?entry=preview_blocked",
      reason: "blocked_preview",
    };
  }

  return {
    destination: "/paywall?entry=preview_blocked",
    reason: "conservative_block",
  };
}

export async function evaluatePreviewEligibilityForCurrentTenant(params?: {
  sourceFingerprint?: string | null;
}): Promise<PreviewEligibilityResult> {
  const tenantResolution = await resolveTenantIdForCurrentUser();

  if (!tenantResolution.tenantId) {
    return {
      status: tenantResolution.error === "unauthorized" ? "unauthorized" : "forbidden",
      tenantId: null,
      previewBusinessKey: null,
      blockReason: null,
      sourceFingerprint: params?.sourceFingerprint?.trim() || null,
      signalsUsed: [],
      axis: null,
      error: tenantResolution.error,
      comparisonReady: false,
      comparisonReason: null,
      partialPreviewReady: false,
      previewMode: "none",
      partialSignals: {
        trackingLinksCount: 0,
        trackingSessionsCount: 0,
        clickEventsCount: 0,
        conversationsCount: 0,
        salesCount: 0,
        attributionResultsCount: 0,
        originsWithCommercialSignalCount: 0,
      },
      partialBlockReason: "unavailable",
    };
  }

  return evaluatePreviewEligibilityForTenant({
    tenantId: tenantResolution.tenantId,
    sourceFingerprint: params?.sourceFingerprint ?? null,
    useRequestHeadersForFingerprint: true,
  });
}

export async function evaluateOfficialFlowGateForTenant(
  tenantId: string,
  params?: { sourceFingerprint?: string | null }
): Promise<OfficialFlowGateResult> {
  const eligibility = await evaluatePreviewEligibilityForTenant({
    tenantId,
    sourceFingerprint: params?.sourceFingerprint ?? null,
    useRequestHeadersForFingerprint: false,
    useAdminClient: true,
  });

  const hasActiveSubscription = await hasActiveSubscriptionForTenant(tenantId, {
    useAdminClient: true,
  });
  const comparison = hasActiveSubscription
    ? { comparisonReady: false, comparisonReason: null }
    : await loadComparisonStateForTenant(tenantId);
  const partial = hasActiveSubscription
    ? {
        partialPreviewReady: false,
        partialSignals: {
          trackingLinksCount: 0,
          trackingSessionsCount: 0,
          clickEventsCount: 0,
          conversationsCount: 0,
          salesCount: 0,
          attributionResultsCount: 0,
          originsWithCommercialSignalCount: 0,
        },
        partialBlockReason: "unavailable" as const,
      }
    : await loadPartialPreviewStateForTenant(tenantId, { useAdminClient: true });
  const previewMode = resolvePreviewMode({
    comparisonReady: comparison.comparisonReady,
    partialPreviewReady: partial.partialPreviewReady,
  });

  return {
    ...eligibility,
    comparisonReady: comparison.comparisonReady,
    comparisonReason: comparison.comparisonReason,
    partialPreviewReady: partial.partialPreviewReady,
    previewMode,
    partialSignals: partial.partialSignals,
    partialBlockReason: partial.partialBlockReason,
    hasActiveSubscription,
    decision: resolveOfficialFlowDecision({
      hasActiveSubscription,
      previewStatus: eligibility.status,
    }),
  };
}

export async function evaluateOfficialFlowGateForCurrentTenant(params?: {
  sourceFingerprint?: string | null;
}): Promise<OfficialFlowGateResult> {
  const eligibility = await evaluatePreviewEligibilityForCurrentTenant(params);
  if (!eligibility.tenantId) {
    return {
      ...eligibility,
      hasActiveSubscription: false,
      decision: null,
    };
  }

  const hasActiveSubscription = await hasActiveSubscriptionForTenant(eligibility.tenantId);
  const comparison = hasActiveSubscription
    ? { comparisonReady: false, comparisonReason: null }
    : await loadComparisonStateForTenant(eligibility.tenantId);
  const partial = hasActiveSubscription
    ? {
        partialPreviewReady: false,
        partialSignals: {
          trackingLinksCount: 0,
          trackingSessionsCount: 0,
          clickEventsCount: 0,
          conversationsCount: 0,
          salesCount: 0,
          attributionResultsCount: 0,
          originsWithCommercialSignalCount: 0,
        },
        partialBlockReason: "unavailable" as const,
      }
    : await loadPartialPreviewStateForTenant(eligibility.tenantId);
  const previewMode = resolvePreviewMode({
    comparisonReady: comparison.comparisonReady,
    partialPreviewReady: partial.partialPreviewReady,
  });

  return {
    ...eligibility,
    comparisonReady: comparison.comparisonReady,
    comparisonReason: comparison.comparisonReason,
    partialPreviewReady: partial.partialPreviewReady,
    previewMode,
    partialSignals: partial.partialSignals,
    partialBlockReason: partial.partialBlockReason,
    hasActiveSubscription,
    decision: resolveOfficialFlowDecision({
      hasActiveSubscription,
      previewStatus: eligibility.status,
    }),
  };
}
