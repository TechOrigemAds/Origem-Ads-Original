import { createHash } from "crypto";
import { createClient } from "@/lib/supabase/server";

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
};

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
}): PreviewEligibilityState {
  const consumedAt = params.existingState?.preview_consumed_at ?? null;
  if (consumedAt) {
    return {
      status: "blocked",
      previewBusinessKey: params.previewBusinessKey,
      blockReason:
        params.existingState?.preview_block_reason?.trim() || "preview_already_consumed",
    };
  }

  return {
    status: "eligible",
    previewBusinessKey: params.previewBusinessKey,
    blockReason: null,
  };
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

  const profileTenantId =
    (profileResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (profileTenantId) return { tenantId: profileTenantId, error: null };

  const ownerTenantId = (ownerResult.data as TenantCandidate | null)?.id ?? null;
  if (ownerTenantId) return { tenantId: ownerTenantId, error: null };

  const memberTenantId =
    (memberResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (memberTenantId) return { tenantId: memberTenantId, error: null };

  const legacyTenantId =
    (legacyResult.data as TenantCandidate | null)?.tenant_id ?? null;
  if (legacyTenantId) return { tenantId: legacyTenantId, error: null };

  return { tenantId: null, error: "forbidden" };
}

async function loadPreviewSignals(tenantId: string): Promise<PreviewSignalSet> {
  const supabase = await createClient();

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

  const phoneSignals = uniqueSorted(
    trackingRows.map((row) => normalizePhone(row.phone_number))
  );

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

async function hasActiveSubscriptionForTenant(tenantId: string): Promise<boolean> {
  const supabase = await createClient();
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
    };
  }

  try {
    const tenantId = tenantResolution.tenantId;
    const signals = await loadPreviewSignals(tenantId);
    const keyResult = buildPreviewBusinessKey(signals);
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("preview_state")
      .select("preview_consumed_at,preview_block_reason")
      .eq("tenant_id", tenantId)
      .eq("preview_business_key", keyResult.previewBusinessKey)
      .maybeSingle();

    if (error) {
      return {
        status: "error",
        tenantId,
        previewBusinessKey: keyResult.previewBusinessKey,
        blockReason: null,
        sourceFingerprint: params?.sourceFingerprint?.trim() || null,
        signalsUsed: keyResult.signalsUsed,
        axis: keyResult.axis,
        error: error.message,
      };
    }

    const derived = derivePreviewEligibilityFromRow({
      previewBusinessKey: keyResult.previewBusinessKey,
      existingState: (data ?? null) as PreviewStateRow | null,
    });

    return {
      status: derived.status,
      tenantId,
      previewBusinessKey: derived.previewBusinessKey,
      blockReason: derived.blockReason,
      sourceFingerprint: params?.sourceFingerprint?.trim() || null,
      signalsUsed: keyResult.signalsUsed,
      axis: keyResult.axis,
      error: null,
    };
  } catch (error) {
    return {
      status: "error",
      tenantId: tenantResolution.tenantId,
      previewBusinessKey: null,
      blockReason: null,
      sourceFingerprint: params?.sourceFingerprint?.trim() || null,
      signalsUsed: [],
      axis: null,
      error: error instanceof Error ? error.message : "preview_eligibility_failed",
    };
  }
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

  const hasActiveSubscription = await hasActiveSubscriptionForTenant(
    eligibility.tenantId
  );

  return {
    ...eligibility,
    hasActiveSubscription,
    decision: resolveOfficialFlowDecision({
      hasActiveSubscription,
      previewStatus: eligibility.status,
    }),
  };
}
