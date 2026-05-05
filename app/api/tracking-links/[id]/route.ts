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

type InvestmentMode = "daily" | "last_7d";
type InvestmentState = "not_informed" | "manual" | "manual_stale" | "imported";
type InvestmentSource = "not_informed" | "manual" | "imported";

const ATTRIBUTION_EXPLANATION_FALLBACK =
  "Esta origem já gerou uma venda atribuída. Use este sinal como leitura inicial enquanto o Radar consolida mais dados.";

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

function readConfidenceScore(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value >= 0 && value <= 1) return value;
    if (value > 1 && value <= 100) return value / 100;
    return null;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return null;
    if (parsed >= 0 && parsed <= 1) return parsed;
    if (parsed > 1 && parsed <= 100) return parsed / 100;
  }

  return null;
}

function readDateLike(value: unknown): string | null {
  const raw = readString(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function readObject(value: unknown): GenericRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as GenericRecord;
}

function resolveInvestmentMode(value: unknown): InvestmentMode | null {
  if (value === "daily" || value === "last_7d") return value;
  return null;
}

function isUuid(value: string | null): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function toIsoDateUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildManualSpendDistribution(params: {
  mode: InvestmentMode;
  value: number;
  now: Date;
}): Array<{ date: string; spend: number }> {
  const { mode, value, now } = params;
  if (mode === "daily") {
    return [{ date: toIsoDateUTC(now), spend: Number(value.toFixed(2)) }];
  }

  const totalCents = Math.round(value * 100);
  const base = Math.floor(totalCents / 7);
  const remainder = totalCents - base * 7;
  const rows: Array<{ date: string; spend: number }> = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - offset);
    const extra = 6 - offset < remainder ? 1 : 0;
    rows.push({
      date: toIsoDateUTC(d),
      spend: (base + extra) / 100,
    });
  }

  return rows;
}

type SpendPromotionSummary = {
  promoted: number;
  skipped: number;
  skippedReasons: string[];
};

async function promoteManualInvestmentToAdMetricsDaily(params: {
  supabase: SupabaseClient;
  tenantId: string;
  trackingLinkId: string;
  adId: string;
  mode: InvestmentMode;
  value: number;
}): Promise<SpendPromotionSummary> {
  const { supabase, tenantId, trackingLinkId, adId, mode, value } = params;
  const now = new Date();
  const rows = buildManualSpendDistribution({ mode, value, now });
  const summary: SpendPromotionSummary = {
    promoted: 0,
    skipped: 0,
    skippedReasons: [],
  };

  for (const row of rows) {
    const { data: existing, error: existingError } = await supabase
      .from("ad_metrics_daily")
      .select("tenant_id,ad_id,date,spend,spend_source,source_tracking_link_id")
      .eq("tenant_id", tenantId)
      .eq("ad_id", adId)
      .eq("date", row.date)
      .maybeSingle();

    if (existingError) {
      throw new Error(
        existingError.message || "Falha ao ler ad_metrics_daily para promoção manual."
      );
    }

    const existingRow = (existing ?? null) as GenericRecord | null;
    const existingSpend = readNumber(existingRow?.spend) ?? 0;
    const existingSource = readString(existingRow?.spend_source);
    const existingTrackingLinkId = readString(existingRow?.source_tracking_link_id);
    const isManualFromSameLink =
      existingSource === "manual_tracking_link" &&
      existingTrackingLinkId === trackingLinkId;

    if (existingSpend > 0 && !isManualFromSameLink) {
      summary.skipped += 1;
      summary.skippedReasons.push(
        `date=${row.date}: spend positivo existente preservado (${existingSource ?? "sem_proveniencia"}).`
      );
      continue;
    }

    if (existingRow) {
      const { error: updateError } = await supabase
        .from("ad_metrics_daily")
        .update({
          spend: row.spend,
          spend_source: "manual_tracking_link",
          spend_origin: "tracking_link_investment",
          source_tracking_link_id: trackingLinkId,
          investment_mode: mode,
          manual_investment_value: value,
          spend_source_updated_at: now.toISOString(),
        })
        .eq("tenant_id", tenantId)
        .eq("ad_id", adId)
        .eq("date", row.date);

      if (updateError) {
        throw new Error(
          updateError.message || "Falha ao atualizar spend manual em ad_metrics_daily."
        );
      }

      summary.promoted += 1;
      continue;
    }

    const { error: insertError } = await supabase.from("ad_metrics_daily").insert({
      tenant_id: tenantId,
      ad_id: adId,
      date: row.date,
      spend: row.spend,
      spend_source: "manual_tracking_link",
      spend_origin: "tracking_link_investment",
      source_tracking_link_id: trackingLinkId,
      investment_mode: mode,
      manual_investment_value: value,
      spend_source_updated_at: now.toISOString(),
    });

    if (insertError) {
      throw new Error(
        insertError.message || "Falha ao inserir spend manual em ad_metrics_daily."
      );
    }

    summary.promoted += 1;
  }

  return summary;
}

function pickInvestmentValue(row: GenericRecord | null): number | null {
  if (!row) return null;
  const candidates = [
    row.spend,
    row.spend_7d,
    row.investment_7d,
    row.investment_30d,
  ];

  for (const candidate of candidates) {
    const numberValue = readNumber(candidate);
    if (numberValue !== null) {
      return numberValue;
    }
  }

  return null;
}

function pickInvestmentUpdatedAt(row: GenericRecord | null): string | null {
  if (!row) return null;
  const candidates = [row.updated_at, row.created_at, row.date, row.as_of];
  for (const candidate of candidates) {
    const dateValue = readDateLike(candidate);
    if (dateValue) return dateValue;
  }
  return null;
}

function pickMatchingRadarRow(params: {
  rows: GenericRecord[];
  adId: string;
}): GenericRecord | null {
  const { rows, adId } = params;
  for (const row of rows) {
    const candidates = [
      readString(row.external_ad_id),
      readString(row.ad_id),
      readString(row.externaladid),
      readString(row.adid),
    ];

    if (candidates.some((candidate) => candidate === adId)) {
      return row;
    }
  }
  return null;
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
  const metadata = readObject(item.metadata);
  const investmentMetadata = readObject(metadata?.investment);

  const manualMode = resolveInvestmentMode(investmentMetadata?.mode);
  const manualValue = readNumber(investmentMetadata?.value);
  const manualUpdatedAt = readDateLike(investmentMetadata?.updated_at);

  let importedValue: number | null = null;
  let importedUpdatedAt: string | null = null;
  if (adId) {
    const { data: radarData, error: radarError } = await supabase
      .from("ad_profit_radar")
      .select("*")
      .eq("tenant_id", tenantId)
      .limit(200);

    if (radarError) {
      return NextResponse.json(
        { error: radarError.message || "Falha ao carregar investimento importado." },
        { status: 500 }
      );
    }

    const radarRows = ((radarData ?? []) as unknown[]).filter(
      (row): row is GenericRecord => Boolean(readObject(row))
    );
    const matchingRow = pickMatchingRadarRow({ rows: radarRows, adId });
    importedValue = pickInvestmentValue(matchingRow);
    importedUpdatedAt = pickInvestmentUpdatedAt(matchingRow);
  }

  const now = Date.now();
  const manualAgeDays =
    manualUpdatedAt && !Number.isNaN(new Date(manualUpdatedAt).getTime())
      ? Math.floor((now - new Date(manualUpdatedAt).getTime()) / (1000 * 60 * 60 * 24))
      : null;
  const importedUsable =
    importedValue !== null && importedValue > 0 && importedUpdatedAt !== null;
  const manualUsable =
    manualValue !== null &&
    manualValue > 0 &&
    manualMode !== null &&
    manualUpdatedAt !== null;

  let investmentState: InvestmentState = "not_informed";
  let investmentSource: InvestmentSource = "not_informed";
  let investmentMode: InvestmentMode | null = null;
  let investmentValue: number | null = null;
  let investmentUpdatedAt: string | null = null;

  if (importedUsable) {
    investmentState = "imported";
    investmentSource = "imported";
    investmentMode = "last_7d";
    investmentValue = importedValue;
    investmentUpdatedAt = importedUpdatedAt;
  } else if (manualUsable) {
    const isManualStale = manualAgeDays !== null && manualAgeDays >= 8;
    investmentState = isManualStale ? "manual_stale" : "manual";
    investmentSource = "manual";
    investmentMode = manualMode;
    investmentValue = manualValue;
    investmentUpdatedAt = manualUpdatedAt;
  }

  let latestTrackingSession: Record<string, unknown> | null = null;
  if (adId) {
    const { data: sessionData, error: sessionError } = await supabase
      .from("tracking_sessions")
      .select("tracking_id, ad_id, created_at, expires_at")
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
        }
      : null;
  }

  const latestTrackingId = readString(latestTrackingSession?.tracking_id);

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
  let decisionContext: {
    action: string | null;
    decision: string | null;
    explanation: string | null;
    confidence_score: number | null;
  } | null = null;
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
      const attributionMetadata = readObject(attributionRow.metadata);
      const action = readString(attributionRow.action) ?? readString(attributionRow.decision);
      const decision = readString(attributionRow.decision) ?? readString(attributionRow.action);
      const explanation =
        readString(attributionRow.explanation) ??
        readString(attributionRow.reason) ??
        readString(attributionMetadata?.explanation) ??
        readString(attributionMetadata?.reason) ??
        readString(attributionMetadata?.message) ??
        ATTRIBUTION_EXPLANATION_FALLBACK;
      const confidenceScore = readConfidenceScore(attributionRow.confidence_score);

      latestAttribution = {
        created_at: readString(attributionRow.created_at),
        computed_at: readString(attributionRow.computed_at),
        order_id: readString(attributionRow.order_id),
        click_id: readString(attributionRow.click_id),
        tracking_id: readString(attributionRow.tracking_id),
      };

      decisionContext = {
        action,
        decision,
        explanation,
        confidence_score: confidenceScore,
      };
    }
  }

  return NextResponse.json({
    item: toResponseItem(request.nextUrl.origin, item as TrackingLinkRow),
    investment_context: {
      state: investmentState,
      source: investmentSource,
      mode: investmentMode,
      value: investmentValue,
      updated_at: investmentUpdatedAt,
      stale_after_days: 7,
    },
    latest_tracking_session: latestTrackingSession,
    latest_sale: latestSale,
    latest_attribution: latestAttribution,
    decision_context: decisionContext,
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
    | {
        action?: string;
        mode?: InvestmentMode;
        value?: number;
      }
    | null;

  const action = body?.action;
  if (
    action !== "deactivate" &&
    action !== "reactivate" &&
    action !== "update_investment"
  ) {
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

  if (action === "update_investment") {
    const mode = resolveInvestmentMode(body?.mode);
    const value = readNumber(body?.value);

    if (!mode || value === null || value < 0) {
      return NextResponse.json(
        { error: "Informe modo e valor válidos para salvar o investimento." },
        { status: 400 }
      );
    }

    const existingMetadata = readObject(existingRow?.metadata) ?? {};
    const investmentMetadata = {
      mode,
      value,
      updated_at: new Date().toISOString(),
      source: "manual",
      updated_by: userId,
    };

    const { data: updated, error: updateError } = await supabase
      .from("tracking_links")
      .update({
        metadata: {
          ...existingMetadata,
          investment: investmentMetadata,
        },
      })
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: updateError?.message || "Falha ao salvar investimento." },
        { status: 500 }
      );
    }

    const updatedRow = updated as GenericRecord;
    const linkId = readString(updatedRow.id);
    const adId = readString(updatedRow.ad_id);
    let spendPromotion: SpendPromotionSummary | null = null;

    if (value > 0) {
      if (!linkId) {
        return NextResponse.json(
          { error: "Tracking link sem id válido para promover investimento manual." },
          { status: 500 }
        );
      }

      if (!adId || !isUuid(adId)) {
        return NextResponse.json(
          {
            error:
              "tracking_links.ad_id ausente ou incompatível com ad_metrics_daily.ad_id. Investimento salvo no metadata, sem promoção canônica.",
          },
          { status: 409 }
        );
      }

      try {
        spendPromotion = await promoteManualInvestmentToAdMetricsDaily({
          supabase,
          tenantId,
          trackingLinkId: linkId,
          adId,
          mode,
          value,
        });
      } catch (promotionError) {
        return NextResponse.json(
          {
            error:
              promotionError instanceof Error
                ? promotionError.message
                : "Falha ao promover investimento manual para spend canônico.",
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      item: toResponseItem(request.nextUrl.origin, updated as TrackingLinkRow),
      spend_promotion: spendPromotion,
    });
  }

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
