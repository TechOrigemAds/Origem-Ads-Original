import { NextRequest, NextResponse } from "next/server";
import { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";
import {
  normalizeTenantCapabilities,
  resolvePlanCode,
  type CapabilityOverrides,
} from "@/lib/plans/planCapabilities";
import {
  assertCanCreateActiveTrackingLink,
  type TrackingLinksReadableClient,
} from "@/lib/plans/trackedLinksGuard";

export const runtime = "nodejs";

type TrackingLinkRow = Record<string, unknown>;
type GenericRecord = Record<string, unknown>;
type SupabaseLike = SupabaseClient;

type PlanState = {
  planCode: ReturnType<typeof resolvePlanCode>;
  capabilities: CapabilityOverrides;
};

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
  if (!row) return null;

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
  if (!row) return null;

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

  let tenantResult: { data: unknown; error: unknown } = { data: null, error: null };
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

function isOperationalActiveLink(row: GenericRecord | null): boolean {
  if (!row) return false;
  return row.active !== false && row.archived_at == null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "ID do tracking link é obrigatório." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as
    | { action?: string }
    | null;

  const action = body?.action;
  if (action !== "deactivate" && action !== "reactivate") {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }

  const supabase = auth.context.supabase as SupabaseClient;
  const tenantId = auth.context.tenantId;
  const userId = auth.context.user.id ?? null;

  const { data: existing, error: existingError } = await supabase
    .from("tracking_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json(
      { error: existingError.message || "Falha ao carregar tracking link." },
      { status: 500 }
    );
  }

  if (!existing) {
    return NextResponse.json({ error: "Tracking link não encontrado." }, { status: 404 });
  }

  const existingRow = (existing ?? null) as GenericRecord | null;

  if (action === "reactivate" && !isOperationalActiveLink(existingRow)) {
    const planState = await resolveTenantPlanAndCapabilities({
      supabase,
      tenantId,
    });

    const maxTrackedLinksActive =
      typeof planState.capabilities.max_tracked_links_active === "number" &&
      Number.isFinite(planState.capabilities.max_tracked_links_active)
        ? planState.capabilities.max_tracked_links_active
        : Number.MAX_SAFE_INTEGER;

    const trackingReadable = supabase as unknown as TrackingLinksReadableClient;

    const limitCheck = await assertCanCreateActiveTrackingLink({
      supabase: trackingReadable,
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
  }

  const updatePayload =
    action === "deactivate"
      ? {
          active: false,
          archived_at: new Date().toISOString(),
          archived_reason: "manual_deactivation",
          archived_by: userId,
        }
      : {
          active: true,
          archived_at: null,
          archived_reason: null,
          archived_by: null,
        };

  const { data: updated, error: updateError } = await supabase
    .from("tracking_links")
    .update(updatePayload)
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updated) {
    return NextResponse.json(
      { error: updateError?.message || "Falha ao atualizar tracking link." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    item: toResponseItem(request.nextUrl.origin, updated as TrackingLinkRow),
  });
}
