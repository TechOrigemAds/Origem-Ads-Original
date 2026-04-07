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

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readObject(value: unknown): GenericRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as GenericRecord;
}

function resolveRefCodeHuman(item: GenericRecord): string | null {
  return readString(item.ref_code) || readString(item.link_code);
}

function resolveClickTrackingId(clickRow: GenericRecord | null): string | null {
  if (!clickRow) return null;

  const directTrackingId = readString(clickRow.tracking_id);
  if (directTrackingId) {
    return directTrackingId;
  }

  const metadata = readObject(clickRow.metadata);
  return readString(metadata?.tracking_id);
}

function deriveCirculationStatus(params: {
  item: GenericRecord;
  latestClickEvent: GenericRecord | null;
  latestTrackingSession: GenericRecord | null;
  latestConversation: GenericRecord | null;
  latestSale: GenericRecord | null;
  latestAttribution: GenericRecord | null;
}) {
  const {
    item,
    latestClickEvent,
    latestTrackingSession,
    latestConversation,
    latestSale,
    latestAttribution,
  } = params;

  const isActive = item.active !== false && item.archived_at == null;
  const hasAnySignal = Boolean(
    latestClickEvent ||
      latestTrackingSession ||
      latestConversation ||
      latestSale ||
      latestAttribution
  );

  if (!isActive) {
    return {
      code: "inactive",
      label: "Inativo",
      note: "Link desativado. Sem circulação nova enquanto estiver inativo.",
    };
  }

  if (hasAnySignal) {
    return {
      code: "live",
      label: "Em circulação",
      note: "Já existe sinal real recente deste link.",
    };
  }

  return {
    code: "waiting_signal",
    label: "Sem sinal recente",
    note: "Link ativo, aguardando novos cliques e conversas.",
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "ID do tracking link é obrigatório." },
      { status: 400 }
    );
  }

  const supabase = auth.context.supabase as SupabaseClient;
  const tenantId = auth.context.tenantId;

  const { data: itemData, error: itemError } = await supabase
    .from("tracking_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .maybeSingle();

  if (itemError) {
    return NextResponse.json(
      { error: itemError.message || "Falha ao carregar tracking link." },
      { status: 500 }
    );
  }

  if (!itemData) {
    return NextResponse.json({ error: "Tracking link não encontrado." }, { status: 404 });
  }

  const item = itemData as GenericRecord;
  const adId = readString(item.ad_id);
  const trackingLinkId = readString(item.id);
  const refCodeHuman = resolveRefCodeHuman(item);

  let latestClickEvent: Record<string, unknown> | null = null;
  let latestClickTrackingId: string | null = null;
  if (trackingLinkId) {
    const { data: clickData, error: clickError } = await supabase
      .from("click_events")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("tracking_link_id", trackingLinkId)
      .order("clicked_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clickError) {
      return NextResponse.json(
        { error: clickError.message || "Falha ao carregar clique recente." },
        { status: 500 }
      );
    }

    if (clickData) {
      const clickRow = clickData as GenericRecord;
      latestClickTrackingId = resolveClickTrackingId(clickRow);
      latestClickEvent = {
        id: readString(clickRow.id),
        click_id: readString(clickRow.click_id),
        ref_code: readString(clickRow.ref_code),
        ad_id: readString(clickRow.ad_id),
        clicked_at: readString(clickRow.clicked_at),
        created_at: readString(clickRow.created_at),
      };
    }
  }

  let latestTrackingSession: Record<string, unknown> | null = null;
  if (latestClickTrackingId) {
    const { data: sessionData, error: sessionError } = await supabase
      .from("tracking_sessions")
      .select("tracking_id, ad_id, created_at, expires_at, journey_id")
      .eq("tenant_id", tenantId)
      .eq("tracking_id", latestClickTrackingId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError) {
      return NextResponse.json(
        { error: sessionError.message || "Falha ao carregar sessao recente." },
        { status: 500 }
      );
    }

    latestTrackingSession = sessionData
      ? {
          tracking_id: readString(sessionData.tracking_id),
          ad_id: readString(sessionData.ad_id),
          created_at: readString(sessionData.created_at),
          expires_at: readString(sessionData.expires_at),
          journey_id: readString(sessionData.journey_id),
        }
      : null;
  }

  if (!latestTrackingSession && adId) {
    const { data: sessionData, error: sessionError } = await supabase
      .from("tracking_sessions")
      .select("tracking_id, ad_id, created_at, expires_at, journey_id")
      .eq("tenant_id", tenantId)
      .eq("ad_id", adId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionError) {
      return NextResponse.json(
        { error: sessionError.message || "Falha ao carregar sessão recente." },
        { status: 500 }
      );
    }

    latestTrackingSession = sessionData
      ? {
          tracking_id: readString(sessionData.tracking_id),
          ad_id: readString(sessionData.ad_id),
          created_at: readString(sessionData.created_at),
          expires_at: readString(sessionData.expires_at),
          journey_id: readString(sessionData.journey_id),
        }
      : null;
  }

  const latestTrackingId = readString(latestTrackingSession?.tracking_id);
  const latestJourneyId = readString(latestTrackingSession?.journey_id);

  let latestSale: Record<string, unknown> | null = null;
  let latestOrderId: string | null = null;
  if (latestTrackingId) {
    const trackingOrderKey = `trk:${latestTrackingId}`;
    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("tenant_id", tenantId)
      .or(`tracking_id.eq.${latestTrackingId},external_order_id.eq.${trackingOrderKey}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (orderError) {
      return NextResponse.json(
        { error: orderError.message || "Falha ao carregar venda recente." },
        { status: 500 }
      );
    }

    if (orderData) {
      const orderRow = orderData as GenericRecord;
      latestOrderId = readString(orderRow.id);
      latestSale = {
        revenue: readNumber(orderRow.revenue) ?? readNumber(orderRow.order_value),
        value: readNumber(orderRow.order_value) ?? readNumber(orderRow.revenue),
        confirmed_at: readString(orderRow.confirmed_at),
        created_at: readString(orderRow.created_at),
        external_id:
          readString(orderRow.external_order_id) ?? readString(orderRow.order_id),
        unique_external_id: readString(orderRow.unique_external_id),
      };
    }
  }

  let latestAttribution: Record<string, unknown> | null = null;
  if (latestTrackingId || latestOrderId) {
    let attributionQuery = supabase
      .from("attribution_results")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (latestTrackingId && latestOrderId) {
      attributionQuery = attributionQuery.or(
        `tracking_id.eq.${latestTrackingId},order_id.eq.${latestOrderId}`
      );
    } else if (latestTrackingId) {
      attributionQuery = attributionQuery.eq("tracking_id", latestTrackingId);
    } else if (latestOrderId) {
      attributionQuery = attributionQuery.eq("order_id", latestOrderId);
    }

    const { data: attributionData, error: attributionError } =
      await attributionQuery.maybeSingle();

    if (attributionError) {
      return NextResponse.json(
        { error: attributionError.message || "Falha ao carregar atribuição recente." },
        { status: 500 }
      );
    }

    if (attributionData) {
      const attributionRow = attributionData as GenericRecord;
      latestAttribution = {
        created_at: readString(attributionRow.created_at),
        computed_at: readString(attributionRow.computed_at),
        order_id: readString(attributionRow.order_id),
        click_id: readString(attributionRow.click_id),
        tracking_id: readString(attributionRow.tracking_id),
      };
    }
  }

  let latestConversation: Record<string, unknown> | null = null;
  if (latestJourneyId) {
    const { data: conversationData, error: conversationError } = await supabase
      .from("conversation_events")
      .select(
        "id,conversation_key,role,event_type,message_text,occurred_at,created_at,journey_id,click_id"
      )
      .eq("tenant_id", tenantId)
      .eq("journey_id", latestJourneyId)
      .order("occurred_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (conversationError) {
      return NextResponse.json(
        { error: conversationError.message || "Falha ao carregar contexto de conversa." },
        { status: 500 }
      );
    }

    if (conversationData) {
      const conversationRow = conversationData as GenericRecord;
      latestConversation = {
        id: readString(conversationRow.id),
        conversation_key: readString(conversationRow.conversation_key),
        role: readString(conversationRow.role),
        event_type: readString(conversationRow.event_type),
        message_text: readString(conversationRow.message_text),
        occurred_at: readString(conversationRow.occurred_at),
        created_at: readString(conversationRow.created_at),
        journey_id: readString(conversationRow.journey_id),
        click_id: readString(conversationRow.click_id),
      };
    }
  }

  const circulationStatus = deriveCirculationStatus({
    item,
    latestClickEvent,
    latestTrackingSession,
    latestConversation,
    latestSale,
    latestAttribution,
  });

  const saleContextTrackingId = readString(latestTrackingSession?.tracking_id);
  const saleContextAdId = readString(latestTrackingSession?.ad_id);
  const saleContextCreatedAt = readString(latestTrackingSession?.created_at);
  const saleContextExpiresAt = readString(latestTrackingSession?.expires_at);
  const saleContextConversationKey = readString(latestConversation?.conversation_key);
  const expiresAtMs = saleContextExpiresAt ? Date.parse(saleContextExpiresAt) : null;
  const hasInvalidExpiresAt =
    saleContextExpiresAt !== null &&
    (expiresAtMs === null || Number.isNaN(expiresAtMs));
  const isExpired = !hasInvalidExpiresAt && typeof expiresAtMs === "number"
    ? expiresAtMs <= Date.now()
    : false;

  let saleContextStatus = "ready";
  let saleBlockedReason: string | null = null;

  if (!latestTrackingSession) {
    saleContextStatus = "missing_session";
    saleBlockedReason = "Ainda nao ha conversa recente pronta para confirmar venda.";
  } else if (!saleContextTrackingId || !saleContextAdId) {
    saleContextStatus = "missing_required_context";
    saleBlockedReason = "Ainda nao ha conversa recente pronta para confirmar venda.";
  } else if (hasInvalidExpiresAt) {
    saleContextStatus = "invalid_expiration";
    saleBlockedReason =
      "A sessao mais recente esta com validade inconsistente. Gere uma conversa nova antes de confirmar venda.";
  } else if (isExpired) {
    saleContextStatus = "expired";
    saleBlockedReason =
      "A ultima conversa deste link expirou. Gere uma conversa nova antes de confirmar venda.";
  }

  const saleContextSummary = {
    status: saleContextStatus,
    tracking_id: saleContextTrackingId,
    ad_id: saleContextAdId,
    created_at: saleContextCreatedAt,
    expires_at: saleContextExpiresAt,
    blocked_reason: saleBlockedReason,
    conversation_key: saleContextConversationKey,
    ref_code_human: refCodeHuman,
    has_required_context:
      saleContextStatus === "ready" &&
      Boolean(saleContextTrackingId && saleContextAdId),
  };

  return NextResponse.json({
    item: toResponseItem(request.nextUrl.origin, item as TrackingLinkRow),
    latest_tracking_session: latestTrackingSession,
    latest_sale: latestSale,
    latest_attribution: latestAttribution,
    latest_click_event: latestClickEvent,
    latest_conversation: latestConversation,
    circulation_status: circulationStatus,
    ref_code_human: refCodeHuman,
    sale_context_summary: saleContextSummary,
  });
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
