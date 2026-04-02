import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import {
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

  // Brasil sem código do país
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  // aceita apenas formato brasileiro simples do seu fluxo atual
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

function extractPlanCodeFromRow(row: GenericRecord | null): string | null {
  if (!row) {
    return null;
  }

  const candidates = [
    row.plan_code,
    row.plan,
    row.subscription_plan,
    row.current_plan,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  return null;
}

function extractCapabilitiesFromRow(
  row: GenericRecord | null
): CapabilityOverrides | null {
  if (!row) {
    return null;
  }

  const direct = row.capabilities;
  if (direct && typeof direct === "object" && !Array.isArray(direct)) {
    return direct as CapabilityOverrides;
  }

  const booleanCapabilityKeys = [
    "trial_access",
    "onboarding_minimal",
    "tracking_links_enabled",
    "tracking_table_enabled",
    "campaign_link_registration_enabled",
    "whatsapp_basic_tracking_enabled",
    "basic_radar_enabled",
    "best_worst_origin_enabled",
    "basic_decision_signals_enabled",
    "essential_monitoring_enabled",
    "money_leak_enabled",
    "expected_revenue_enabled",
    "confidence_score_enabled",
    "advanced_origin_reading_enabled",
    "creative_comparison_enabled",
    "whatsapp_alerts_enabled",
    "continuous_recommendations_enabled",
    "advanced_signal_density_enabled",
  ] as const;

  type BooleanCapabilityKey = (typeof booleanCapabilityKeys)[number];

  const extracted: Partial<Record<BooleanCapabilityKey, boolean>> & {
    max_tracked_links_active?: number;
  } = {};

  let hasAny = false;

  for (const key of booleanCapabilityKeys) {
    const value = row[key];
    if (typeof value === "boolean") {
      extracted[key] = value;
      hasAny = true;
    }
  }

  const maxTrackedLinks = row.max_tracked_links_active;
  if (typeof maxTrackedLinks === "number") {
    extracted.max_tracked_links_active = maxTrackedLinks;
    hasAny = true;
  }

  return hasAny ? (extracted as CapabilityOverrides) : null;
}

async function resolveTenantPlanAndCapabilities(params: {
  supabase: SupabaseLike;
  tenantId: string;
}): Promise<PlanState> {
  const { supabase, tenantId } = params;

  // 1) tenta tabela tenants
  let tenantResult: { data: unknown; error: unknown } = {
    data: null,
    error: null,
  };
  try {
    tenantResult = await supabase
      .from("tenants")
      .select("plan_code, plan, subscription_plan, current_plan, capabilities")
      .eq("id", tenantId)
      .maybeSingle();
  } catch {
    tenantResult = { data: null, error: null };
  }

  const tenantRow = (tenantResult?.data ?? null) as GenericRecord | null;

  const tenantPlanCode = extractPlanCodeFromRow(tenantRow);
  const tenantCapabilities = extractCapabilitiesFromRow(tenantRow);

  if (tenantPlanCode || tenantCapabilities) {
    const resolvedPlanCode = resolvePlanCode(tenantPlanCode);
    return {
      planCode: resolvedPlanCode,
      capabilities: normalizeTenantCapabilities(
        resolvedPlanCode,
        tenantCapabilities
      ),
    };
  }

  // 2) tenta tabela tenant_capabilities
  let capabilitiesResult: { data: unknown; error: unknown } = {
    data: null,
    error: null,
  };
  try {
    capabilitiesResult = await supabase
      .from("tenant_capabilities")
      .select(
        [
          "plan_code",
          "plan",
          "subscription_plan",
          "current_plan",
          "trial_access",
          "onboarding_minimal",
          "tracking_links_enabled",
          "tracking_table_enabled",
          "campaign_link_registration_enabled",
          "whatsapp_basic_tracking_enabled",
          "basic_radar_enabled",
          "best_worst_origin_enabled",
          "basic_decision_signals_enabled",
          "essential_monitoring_enabled",
          "money_leak_enabled",
          "expected_revenue_enabled",
          "confidence_score_enabled",
          "advanced_origin_reading_enabled",
          "creative_comparison_enabled",
          "whatsapp_alerts_enabled",
          "continuous_recommendations_enabled",
          "advanced_signal_density_enabled",
          "max_tracked_links_active",
        ].join(",")
      )
      .eq("tenant_id", tenantId)
      .maybeSingle();
  } catch {
    capabilitiesResult = { data: null, error: null };
  }

  const capabilitiesRow = (capabilitiesResult?.data ?? null) as GenericRecord | null;

  const rowPlanCode = extractPlanCodeFromRow(capabilitiesRow);
  const rowCapabilities = extractCapabilitiesFromRow(capabilitiesRow);

  const resolvedPlanCode = resolvePlanCode(rowPlanCode);

  return {
    planCode: resolvedPlanCode,
    capabilities: normalizeTenantCapabilities(resolvedPlanCode, rowCapabilities),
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