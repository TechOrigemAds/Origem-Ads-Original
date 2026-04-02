import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import {
  ALL_CAPABILITY_KEYS,
  normalizeTenantCapabilities,
  resolvePlanCode,
  type CapabilityOverrides,
} from "@/lib/plans/planCapabilities";
import { assertCanCreateActiveTrackingLink } from "@/lib/plans/trackedLinksGuard";

export const runtime = "nodejs";

type TrackingLinkRow = Record<string, unknown>;
type GenericRecord = Record<string, unknown>;

type SupabaseLike = {
  from: (table: string) => any;
};

type PlanState = {
  planCode: ReturnType<typeof resolvePlanCode>;
  capabilities: CapabilityOverrides;
};

type KeyValueCapabilitiesState = {
  planCode: string | null;
  capabilities: CapabilityOverrides | null;
};

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);
}

function sanitizeNullable(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function sanitizeUuidNullable(value: unknown): string | null {
  const raw = sanitizeNullable(value);

  if (!raw) {
    return null;
  }

  return isUuid(raw) ? raw : null;
}

function normalizePhone(value: unknown): string | null {
  const raw = sanitizeNullable(value);

  if (!raw) {
    return null;
  }

  let digits = raw.replace(/\D/g, "");

  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  if (digits.length < 12 || digits.length > 13) {
    return null;
  }

  return digits;
}

function buildPublicTrackingUrl(origin: string, slug: string): string {
  return `${origin}/r/${slug}`;
}

function toResponseItem(origin: string, row: TrackingLinkRow) {
  const slug = typeof row.slug === "string" ? row.slug : null;

  return {
    ...row,
    public_tracking_url: slug ? buildPublicTrackingUrl(origin, slug) : null,
  };
}

function extractObject(value: unknown): GenericRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as GenericRecord;
}

function extractBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (value === 1) return true;
    if (value === 0) return false;
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (["true", "1", "yes", "y", "enabled", "active", "on"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no", "n", "disabled", "inactive", "off"].includes(normalized)) {
    return false;
  }

  return null;
}

function extractNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function extractPlanCodeFromCandidates(candidates: unknown[]): string | null {
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  return null;
}

function extractPlanCodeFromRow(row: GenericRecord | null): string | null {
  if (!row) {
    return null;
  }

  const metadata = extractObject(row.metadata);

  return extractPlanCodeFromCandidates([
    row.plan_code,
    row.plan,
    row.subscription_plan,
    row.current_plan,
    row.profile,
    metadata?.plan_code,
    metadata?.plan,
    metadata?.subscription_plan,
    metadata?.current_plan,
    metadata?.profile,
    typeof metadata?.value === "string" ? metadata.value : null,
  ]);
}

function extractCapabilitiesFromWideRow(
  row: GenericRecord | null
): CapabilityOverrides | null {
  if (!row) {
    return null;
  }

  const metadata = extractObject(row.metadata);
  const extracted: CapabilityOverrides = {};
  let hasAny = false;

  for (const key of ALL_CAPABILITY_KEYS) {
    const direct = extractBoolean(row[key]);
    const metadataValue = extractBoolean(metadata?.[key]);

    const resolved =
      typeof direct === "boolean"
        ? direct
        : typeof metadataValue === "boolean"
          ? metadataValue
          : null;

    if (typeof resolved === "boolean") {
      extracted[key] = resolved;
      hasAny = true;
    }
  }

  const maxTrackedLinksActive =
    extractNumber(row.max_tracked_links_active) ??
    extractNumber(metadata?.max_tracked_links_active);

  if (typeof maxTrackedLinksActive === "number" && maxTrackedLinksActive > 0) {
    extracted.max_tracked_links_active = maxTrackedLinksActive;
    hasAny = true;
  }

  return hasAny ? extracted : null;
}

function extractCapabilityKeyFromRow(row: GenericRecord): string | null {
  const candidates = [
    row.capability_key,
    row.capability_name,
    row.capability,
    row.key,
    row.name,
    row.slug,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim().toLowerCase();
    }
  }

  return null;
}

function mergeCapabilityOverrides(
  base: CapabilityOverrides | null,
  extra: CapabilityOverrides | null
): CapabilityOverrides | null {
  if (!base && !extra) {
    return null;
  }

  return {
    ...(base ?? {}),
    ...(extra ?? {}),
  };
}

function extractCapabilitiesFromKeyValueRows(
  rows: GenericRecord[]
): KeyValueCapabilitiesState {
  let planCode: string | null = null;
  let capabilities: CapabilityOverrides | null = null;

  for (const row of rows) {
    const metadata = extractObject(row.metadata);
    const wideCapabilities = extractCapabilitiesFromWideRow(row);

    if (wideCapabilities) {
      capabilities = mergeCapabilityOverrides(capabilities, wideCapabilities);
    }

    const rowPlanCode = extractPlanCodeFromRow(row);
    if (rowPlanCode) {
      planCode = rowPlanCode;
    }

    const capabilityKey = extractCapabilityKeyFromRow(row);
    const isEnabled =
      extractBoolean(row.is_enabled) ??
      extractBoolean(row.enabled) ??
      extractBoolean(row.active) ??
      extractBoolean(metadata?.is_enabled) ??
      extractBoolean(metadata?.enabled) ??
      extractBoolean(metadata?.active);

    if (capabilityKey) {
      if (ALL_CAPABILITY_KEYS.includes(capabilityKey as (typeof ALL_CAPABILITY_KEYS)[number])) {
        if (typeof isEnabled === "boolean") {
          capabilities = {
            ...(capabilities ?? {}),
            [capabilityKey]: isEnabled,
          };
        }
      }

      if (capabilityKey === "max_tracked_links_active") {
        const maxTrackedLinksActive =
          extractNumber(row.value) ??
          extractNumber(row.max_tracked_links_active) ??
          extractNumber(metadata?.value) ??
          extractNumber(metadata?.max_tracked_links_active);

        if (typeof maxTrackedLinksActive === "number" && maxTrackedLinksActive > 0) {
          capabilities = {
            ...(capabilities ?? {}),
            max_tracked_links_active: maxTrackedLinksActive,
          };
        }
      }

      if (
        capabilityKey === "profile" ||
        capabilityKey === "plan" ||
        capabilityKey === "plan_code" ||
        capabilityKey === "subscription_plan" ||
        capabilityKey === "current_plan"
      ) {
        const planFromKeyValue = extractPlanCodeFromCandidates([
          row.value,
          row.plan,
          row.plan_code,
          row.profile,
          metadata?.value,
          metadata?.plan,
          metadata?.plan_code,
          metadata?.profile,
        ]);

        if (planFromKeyValue) {
          planCode = planFromKeyValue;
        }
      }
    }

    if (metadata) {
      for (const key of ALL_CAPABILITY_KEYS) {
        const metadataValue = extractBoolean(metadata[key]);
        if (typeof metadataValue === "boolean") {
          capabilities = {
            ...(capabilities ?? {}),
            [key]: metadataValue,
          };
        }
      }

      const maxTrackedLinksActive = extractNumber(metadata.max_tracked_links_active);
      if (typeof maxTrackedLinksActive === "number" && maxTrackedLinksActive > 0) {
        capabilities = {
          ...(capabilities ?? {}),
          max_tracked_links_active: maxTrackedLinksActive,
        };
      }

      const metadataPlanCode = extractPlanCodeFromCandidates([
        metadata.profile,
        metadata.plan,
        metadata.plan_code,
        metadata.subscription_plan,
        metadata.current_plan,
      ]);

      if (metadataPlanCode) {
        planCode = metadataPlanCode;
      }
    }
  }

  return { planCode, capabilities };
}

function isSubscriptionActive(row: GenericRecord): boolean {
  const activeFlag =
    extractBoolean(row.active) ??
    extractBoolean(row.is_active) ??
    extractBoolean(row.enabled);

  if (activeFlag === true) {
    return true;
  }

  const status = extractPlanCodeFromCandidates([
    row.status,
    row.stripe_status,
    row.subscription_status,
    row.state,
  ])?.toLowerCase();

  return Boolean(
    status &&
      ["active", "trialing", "trial", "paid"].includes(status)
  );
}

async function resolvePlanCodeFromSubscriptions(params: {
  supabase: SupabaseLike;
  tenantId: string;
}): Promise<string | null> {
  const { supabase, tenantId } = params;

  let subscriptionsResult: { data: unknown; error: unknown } = {
    data: null,
    error: null,
  };

  try {
    subscriptionsResult = await supabase
      .from("subscriptions")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("updated_at", { ascending: false });
  } catch {
    subscriptionsResult = { data: null, error: null };
  }

  const rows = Array.isArray(subscriptionsResult?.data)
    ? (subscriptionsResult.data as GenericRecord[])
    : [];

  if (rows.length === 0) {
    return null;
  }

  const prioritized = [...rows].sort((a, b) => {
    const aScore = isSubscriptionActive(a) ? 1 : 0;
    const bScore = isSubscriptionActive(b) ? 1 : 0;
    return bScore - aScore;
  });

  for (const row of prioritized) {
    const planCode = extractPlanCodeFromRow(row);
    if (planCode) {
      return planCode;
    }
  }

  return null;
}

async function resolveTenantCapabilitiesKeyValue(params: {
  supabase: SupabaseLike;
  tenantId: string;
}): Promise<KeyValueCapabilitiesState> {
  const { supabase, tenantId } = params;

  let capabilitiesResult: { data: unknown; error: unknown } = {
    data: null,
    error: null,
  };

  try {
    capabilitiesResult = await supabase
      .from("tenant_capabilities")
      .select("*")
      .eq("tenant_id", tenantId);
  } catch {
    capabilitiesResult = { data: null, error: null };
  }

  const rows = Array.isArray(capabilitiesResult?.data)
    ? (capabilitiesResult.data as GenericRecord[])
    : [];

  if (rows.length === 0) {
    return { planCode: null, capabilities: null };
  }

  return extractCapabilitiesFromKeyValueRows(rows);
}

async function resolveLegacyTenantState(params: {
  supabase: SupabaseLike;
  tenantId: string;
}): Promise<{ planCode: string | null; capabilities: CapabilityOverrides | null }> {
  const { supabase, tenantId } = params;

  let tenantResult: { data: unknown; error: unknown } = {
    data: null,
    error: null,
  };

  try {
    tenantResult = await supabase
      .from("tenants")
      .select("*")
      .eq("id", tenantId)
      .maybeSingle();
  } catch {
    tenantResult = { data: null, error: null };
  }

  const tenantRow = (tenantResult?.data ?? null) as GenericRecord | null;

  return {
    planCode: extractPlanCodeFromRow(tenantRow),
    capabilities: extractCapabilitiesFromWideRow(tenantRow),
  };
}

async function resolveTenantPlanAndCapabilities(params: {
  supabase: SupabaseLike;
  tenantId: string;
}): Promise<PlanState> {
  const { supabase, tenantId } = params;

  const [subscriptionPlanCode, keyValueState, legacyTenantState] = await Promise.all([
    resolvePlanCodeFromSubscriptions({ supabase, tenantId }),
    resolveTenantCapabilitiesKeyValue({ supabase, tenantId }),
    resolveLegacyTenantState({ supabase, tenantId }),
  ]);

  const resolvedPlanCode = resolvePlanCode(
    subscriptionPlanCode ??
      keyValueState.planCode ??
      legacyTenantState.planCode
  );

  const mergedCapabilities = mergeCapabilityOverrides(
    legacyTenantState.capabilities,
    keyValueState.capabilities
  );

  return {
    planCode: resolvedPlanCode,
    capabilities: normalizeTenantCapabilities(
      resolvedPlanCode,
      mergedCapabilities
    ),
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const supabase = auth.context.supabase as any;
  const tenantId = auth.context.tenantId;

  const { data, error } = await supabase
    .from("tracking_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Falha ao listar tracking links." },
      { status: 500 }
    );
  }

  const items = (data ?? []).map((row: TrackingLinkRow) =>
    toResponseItem(request.nextUrl.origin, row)
  );

  const planState = await resolveTenantPlanAndCapabilities({
    supabase,
    tenantId,
  });

  return NextResponse.json({
    items,
    plan_code: planState.planCode,
    capabilities: planState.capabilities,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const body = (await request.json().catch(() => null)) as GenericRecord | null;

  if (!body) {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const supabase = auth.context.supabase as any;
  const tenantId = auth.context.tenantId;

  const planState = await resolveTenantPlanAndCapabilities({
    supabase,
    tenantId,
  });

  const maxTrackedLinksActive =
    typeof planState.capabilities.max_tracked_links_active === "number" &&
    Number.isFinite(planState.capabilities.max_tracked_links_active)
      ? planState.capabilities.max_tracked_links_active
      : Number.MAX_SAFE_INTEGER;

  const limitCheck = await assertCanCreateActiveTrackingLink({
    supabase: supabase as any,
    tenantId,
    maxTrackedLinksActive,
  });

  if (!limitCheck.ok) {
    return NextResponse.json(
      {
        error: limitCheck.error,
        code: "TRACKING_LINK_LIMIT_REACHED",
        plan_code: planState.planCode,
        limit: limitCheck.state.maxActive,
        activeCount: limitCheck.state.activeCount,
        remaining: limitCheck.state.remaining,
        capabilities: planState.capabilities,
      },
      { status: 403 }
    );
  }

  const name = sanitizeNullable(body.name);
  const destinationType = body.destination_type === "url" ? "url" : "whatsapp";
  const phoneNumber = normalizePhone(body.phone_number);
  const destinationUrl = sanitizeNullable(body.destination_url);

  if (!name) {
    return NextResponse.json(
      { error: "Nome do link é obrigatório." },
      { status: 400 }
    );
  }

  if (destinationType === "whatsapp" && !phoneNumber) {
    return NextResponse.json(
      { error: "Número de WhatsApp é obrigatório para destino WhatsApp." },
      { status: 400 }
    );
  }

  if (destinationType === "url" && !destinationUrl) {
    return NextResponse.json(
      { error: "URL de destino é obrigatória para destino URL." },
      { status: 400 }
    );
  }

  const providedAdId = sanitizeNullable(body.ad_id);

  if (providedAdId && !isUuid(providedAdId)) {
    return NextResponse.json(
      {
        error:
          "ad_id inválido. Informe um UUID real de anúncio ou deixe esse campo vazio.",
        code: "INVALID_AD_ID",
      },
      { status: 400 }
    );
  }

  const baseSlug = slugify(name);
  const slug = `${baseSlug || "origem"}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
  const refCode = crypto.randomUUID().replace(/-/g, "");
  const channel = sanitizeNullable(body.utm_source) ?? "meta";

  const payload = {
    tenant_id: tenantId,
    name,
    slug,
    link_code: refCode,
    ref_code: refCode,
    channel,
    active: body.active === false ? false : true,
    destination_type: destinationType,
    phone_number: destinationType === "whatsapp" ? phoneNumber : null,
    destination_url: destinationType === "url" ? destinationUrl : null,
    prefill_message: sanitizeNullable(body.prefill_message),
    utm_source: sanitizeNullable(body.utm_source),
    utm_medium: sanitizeNullable(body.utm_medium),
    utm_campaign: sanitizeNullable(body.utm_campaign),
    utm_content: sanitizeNullable(body.utm_content),
    utm_term: sanitizeNullable(body.utm_term),
    ad_account_id: sanitizeNullable(body.ad_account_id),
    campaign_id: sanitizeNullable(body.campaign_id),
    adset_id: sanitizeNullable(body.adset_id),
    ad_id: sanitizeUuidNullable(body.ad_id),
  };

  const { data, error } = await supabase
    .from("tracking_links")
    .insert(payload)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Falha ao criar tracking link." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    item: toResponseItem(request.nextUrl.origin, data as TrackingLinkRow),
    plan_code: planState.planCode,
    capabilities: planState.capabilities,
  });
}