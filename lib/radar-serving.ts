import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

export type RadarZone =
  | "money_leak"
  | "losing_money"
  | "keep_watching"
  | "scale_opportunity";

export type ServingRadarRow = {
  adId: string;
  campaignId: string | null;
  spend: number;
  revenue: number;
  conversions: number;
  profit: number;
  action: string;
  roas: number;
  decision: string;
  radarZone: RadarZone;
  reason: string;
  explanation: string;
  confidence: "low" | "medium" | "high";
  confidenceScore: number;
  source: "ad_profit_radar" | "attribution_results";
  missingCanonicalSpend: boolean;
  hasActiveTrackingLink: boolean | null;
  collectionState: "collecting_now" | "historical_no_active_link" | "unknown";
};

type RawRow = Record<string, unknown>;

type AttributionTrackingHealthRow = {
  attribution_total?: number | null;
  attribution_with_tracking_id?: number | null;
  attribution_without_tracking_id?: number | null;
  broken_attribution_count?: number | null;
};

type AttributionMergeMetrics = {
  totalRows: number;
  canonicalTrackingRows: number;
  fallbackTrackingRows: number;
  missingTrackingRows: number;
  canonicalSpendMissingRows: number;
  mismatchRevenueRows: number;
};

type TrackingLinkEvidence = {
  adId: string | null;
  campaignId: string | null;
  activeState: boolean | null;
};

type LinkMatchClassification =
  | "collecting_now"
  | "historical_no_active_link"
  | "unknown"
  | "none";

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (value === 1) return true;
    if (value === 0) return false;
  }

  const normalized = toText(value)?.toLowerCase();
  if (!normalized) {
    return null;
  }

  if (
    normalized === "true" ||
    normalized === "1" ||
    normalized === "yes" ||
    normalized === "active"
  ) {
    return true;
  }

  if (
    normalized === "false" ||
    normalized === "0" ||
    normalized === "no" ||
    normalized === "inactive"
  ) {
    return false;
  }

  return null;
}

function toText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function deriveTrackingLinkActiveState(params: {
  activeRaw: unknown;
  archivedAtRaw: unknown;
}): boolean | null {
  const archivedAt = toText(params.archivedAtRaw);
  if (archivedAt) {
    return false;
  }

  const active = toBoolean(params.activeRaw);
  if (active === true) {
    return true;
  }

  if (active === false) {
    return false;
  }

  return null;
}

function classifyLinkMatches(matches: TrackingLinkEvidence[]): LinkMatchClassification {
  if (matches.length === 0) {
    return "none";
  }

  const hasActive = matches.some((match) => match.activeState === true);
  if (hasActive) {
    return "collecting_now";
  }

  const hasInactive = matches.some((match) => match.activeState === false);
  const hasUnknown = matches.some((match) => match.activeState === null);

  if (hasInactive && !hasUnknown) {
    return "historical_no_active_link";
  }

  return "unknown";
}

async function fetchTrackingLinkEvidence(params: {
  supabase: SupabaseClient;
  tenantId: string;
  rows: ServingRadarRow[];
}): Promise<{
  evidence: TrackingLinkEvidence[];
  warning: string | null;
  schemaIncompatible: boolean;
}> {
  const { supabase, tenantId, rows } = params;

  const adIds = Array.from(new Set(rows.map((row) => row.adId).filter(Boolean)));
  const campaignIds = Array.from(
    new Set(
      rows
        .map((row) => row.campaignId)
        .filter((value): value is string => value !== null)
    )
  );

  if (adIds.length === 0 && campaignIds.length === 0) {
    return { evidence: [], warning: null, schemaIncompatible: false };
  }

  const evidenceMap = new Map<string, TrackingLinkEvidence>();
  const warnings: string[] = [];
  let schemaIncompatible = false;

  const pushRows = (data: unknown[] | null) => {
    for (const row of (data ?? []) as RawRow[]) {
      const adId = toText(row.ad_id);
      const campaignId = toText(row.campaign_id);
      const activeState = deriveTrackingLinkActiveState({
        activeRaw: row.active,
        archivedAtRaw: row.archived_at,
      });

      const key = `${adId ?? "-"}|${campaignId ?? "-"}|${String(activeState)}`;
      if (!evidenceMap.has(key)) {
        evidenceMap.set(key, {
          adId,
          campaignId,
          activeState,
        });
      }
    }
  };

  const queryByColumn = async (column: "ad_id" | "campaign_id", values: string[]) => {
    if (values.length === 0 || schemaIncompatible) {
      return;
    }

    const { data, error } = await supabase
      .from("tracking_links")
      .select("ad_id,campaign_id,active,archived_at")
      .eq("tenant_id", tenantId)
      .in(column, values);

    if (error) {
      if (isSchemaCompatibilityError(error)) {
        schemaIncompatible = true;
        return;
      }

      warnings.push(`Unable to read tracking_links by ${column}: ${error.message}`);
      return;
    }

    pushRows((data ?? []) as unknown[]);
  };

  await queryByColumn("ad_id", adIds);
  await queryByColumn("campaign_id", campaignIds);

  if (schemaIncompatible) {
    return {
      evidence: [],
      warning:
        "Unable to classify collection state from tracking_links due to schema compatibility. Falling back to unknown.",
      schemaIncompatible: true,
    };
  }

  return {
    evidence: Array.from(evidenceMap.values()),
    warning: warnings.length > 0 ? warnings.join(" ") : null,
    schemaIncompatible: false,
  };
}

function classifyRowsCollectionState(params: {
  rows: ServingRadarRow[];
  evidence: TrackingLinkEvidence[];
}): ServingRadarRow[] {
  const { rows, evidence } = params;

  const byAdId = new Map<string, TrackingLinkEvidence[]>();
  const byCampaignId = new Map<string, TrackingLinkEvidence[]>();

  for (const item of evidence) {
    if (item.adId) {
      const bucket = byAdId.get(item.adId) ?? [];
      bucket.push(item);
      byAdId.set(item.adId, bucket);
    }

    if (item.campaignId) {
      const bucket = byCampaignId.get(item.campaignId) ?? [];
      bucket.push(item);
      byCampaignId.set(item.campaignId, bucket);
    }
  }

  return rows.map((row) => {
    const adMatch = classifyLinkMatches(byAdId.get(row.adId) ?? []);
    if (adMatch === "collecting_now") {
      return {
        ...row,
        hasActiveTrackingLink: true,
        collectionState: "collecting_now",
      };
    }
    if (adMatch === "historical_no_active_link") {
      return {
        ...row,
        hasActiveTrackingLink: false,
        collectionState: "historical_no_active_link",
      };
    }
    if (adMatch === "unknown") {
      return {
        ...row,
        hasActiveTrackingLink: null,
        collectionState: "unknown",
      };
    }

    const campaignMatch = classifyLinkMatches(
      row.campaignId ? byCampaignId.get(row.campaignId) ?? [] : []
    );
    if (campaignMatch === "collecting_now") {
      return {
        ...row,
        hasActiveTrackingLink: true,
        collectionState: "collecting_now",
      };
    }
    if (campaignMatch === "historical_no_active_link") {
      return {
        ...row,
        hasActiveTrackingLink: false,
        collectionState: "historical_no_active_link",
      };
    }
    if (campaignMatch === "unknown") {
      return {
        ...row,
        hasActiveTrackingLink: null,
        collectionState: "unknown",
      };
    }

    return {
      ...row,
      hasActiveTrackingLink: null,
      collectionState: "unknown",
    };
  });
}

function explanationFromMetadata(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const metadata = value as Record<string, unknown>;
  return (
    toText(metadata.explanation) ??
    toText(metadata.reason) ??
    toText(metadata.message)
  );
}

function normalizeDecisionValue(value: unknown): string | null {
  const raw = toText(value)?.toLowerCase();
  if (!raw) {
    return null;
  }

  if (raw === "scale" || raw === "escalar") {
    return "scale";
  }

  if (
    raw === "pause" ||
    raw === "pausar" ||
    raw === "stop" ||
    raw === "reduce"
  ) {
    return "pause";
  }

  if (
    raw === "adjust" ||
    raw === "ajustar" ||
    raw === "maintain" ||
    raw === "manter"
  ) {
    return "adjust";
  }

  if (raw === "observe" || raw === "watch" || raw === "observar") {
    return "observe";
  }

  return raw;
}

function clampConfidenceScore(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function parseConfidenceScore(value: unknown): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  if (parsed >= 0 && parsed <= 1) {
    return clampConfidenceScore(parsed);
  }

  if (parsed > 1 && parsed <= 100) {
    return clampConfidenceScore(parsed / 100);
  }

  return null;
}

function parseConfidenceLabel(value: unknown): "low" | "medium" | "high" | null {
  const normalized = toText(value)?.toLowerCase();
  if (!normalized) {
    return null;
  }

  if (normalized.includes("high") || normalized.includes("alta")) {
    return "high";
  }

  if (normalized.includes("medium") || normalized.includes("media")) {
    return "medium";
  }

  if (normalized.includes("low") || normalized.includes("baixa")) {
    return "low";
  }

  return null;
}

function confidenceLabelFromScore(score: number): "low" | "medium" | "high" {
  if (score >= 0.75) {
    return "high";
  }

  if (score >= 0.45) {
    return "medium";
  }

  return "low";
}

function deriveContractConfidence(params: {
  decision: string;
  rawConfidenceScore: unknown;
  rawConfidence: unknown;
  source: ServingRadarRow["source"];
  missingCanonicalSpend: boolean;
}): { confidenceScore: number; confidence: "low" | "medium" | "high" } {
  const scoreFromRaw = parseConfidenceScore(params.rawConfidenceScore);
  if (scoreFromRaw !== null) {
    return {
      confidenceScore: scoreFromRaw,
      confidence: confidenceLabelFromScore(scoreFromRaw),
    };
  }

  const label = parseConfidenceLabel(params.rawConfidence);
  if (label === "high") {
    return { confidenceScore: 0.85, confidence: "high" };
  }
  if (label === "medium") {
    return { confidenceScore: 0.6, confidence: "medium" };
  }
  if (label === "low") {
    return { confidenceScore: 0.3, confidence: "low" };
  }

  if (params.missingCanonicalSpend) {
    return { confidenceScore: 0.25, confidence: "low" };
  }

  const decision = params.decision.toLowerCase();
  if (decision === "scale" || decision === "pause") {
    return {
      confidenceScore: params.source === "attribution_results" ? 0.55 : 0.7,
      confidence: params.source === "attribution_results" ? "medium" : "high",
    };
  }

  if (decision === "adjust") {
    return { confidenceScore: 0.55, confidence: "medium" };
  }

  return { confidenceScore: 0.35, confidence: "low" };
}

function isUuid(value: string | null): boolean {
  if (!value) {
    return false;
  }

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function isSchemaCompatibilityError(error: PostgrestError | null): boolean {
  if (!error) {
    return false;
  }

  const code = (error.code ?? "").toUpperCase();
  if (code === "42P01" || code === "42703" || code === "PGRST204") {
    return true;
  }

  const message = `${error.message} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();
  return (
    message.includes("does not exist") ||
    message.includes("column") ||
    message.includes("relation") ||
    message.includes("could not find")
  );
}

function deriveDecision(params: {
  decisionRaw: unknown;
  roas: number;
  spend: number;
  profit: number;
}): string {
  // Guard rail: without canonical spend, never escalate to pause/money-leak.
  if (params.spend <= 0) {
    return "observe";
  }

  const direct = normalizeDecisionValue(params.decisionRaw);
  if (direct) {
    return direct;
  }

  if (params.roas >= 3) {
    return "scale";
  }

  if (params.roas >= 1.8) {
    return "adjust";
  }

  return "pause";
}

export function normalizeZone(params: {
  radarZoneRaw: unknown;
  decision: string;
  profit: number;
}): RadarZone {
  const rawZone = toText(params.radarZoneRaw)?.toLowerCase() ?? "";

  if (
    rawZone === "money_leak" ||
    rawZone === "losing_money" ||
    rawZone === "keep_watching" ||
    rawZone === "scale_opportunity"
  ) {
    return rawZone;
  }

  if (rawZone === "scale_zone") {
    return "scale_opportunity";
  }

  if (rawZone === "adjust_zone") {
    return "losing_money";
  }

  if (rawZone === "pause_zone") {
    return "money_leak";
  }

  const decision = params.decision.toLowerCase();
  if (decision === "scale") {
    return "scale_opportunity";
  }

  if (decision === "pause") {
    return params.profit < 0 ? "money_leak" : "losing_money";
  }

  if (decision === "adjust") {
    return "losing_money";
  }

  return "keep_watching";
}

export function buildReason(row: {
  decision: string;
  roas: number;
  profit: number;
  source: ServingRadarRow["source"];
}): string {
  const decision = row.decision.toUpperCase();

  if (row.source === "attribution_results") {
    return "Venda atribuida recente aguardando consolidacao completa no radar.";
  }

  if (decision === "SCALE") {
    return `ROAS ${row.roas.toFixed(2)} com lucro de R$ ${row.profit.toFixed(2)}.`;
  }

  if (decision === "PAUSE") {
    return `ROAS ${row.roas.toFixed(2)} com sinal de perda de R$ ${Math.abs(row.profit).toFixed(2)}.`;
  }

  if (decision === "ADJUST") {
    return `ROAS ${row.roas.toFixed(2)} pedindo ajuste antes de escalar.`;
  }

  return `ROAS ${row.roas.toFixed(2)} ainda sem sinal forte.`;
}

function mergeServingRows(
  baseRow: ServingRadarRow,
  attrRow: ServingRadarRow
): ServingRadarRow {
  const spend =
    baseRow.spend <= 0 && attrRow.spend > 0 ? attrRow.spend : baseRow.spend;
  const roas =
    baseRow.roas <= 0 && attrRow.roas > 0 ? attrRow.roas : baseRow.roas;

  const revenue =
    baseRow.revenue <= 0 && attrRow.revenue > 0
      ? attrRow.revenue
      : baseRow.revenue;
  const conversions =
    baseRow.conversions <= 0 && attrRow.conversions > 0
      ? attrRow.conversions
      : baseRow.conversions;
  const profit =
    baseRow.profit <= 0 && attrRow.profit > 0
      ? attrRow.profit
      : baseRow.profit;
  const missingCanonicalSpend =
    baseRow.missingCanonicalSpend ||
    (baseRow.spend <= 0 && attrRow.missingCanonicalSpend);

  // Conservative interpretation: attributed signal without canonical spend is observe/keep_watching.
  const hasAttributedSignalWithoutSpend =
    spend <= 0 && (revenue > 0 || conversions > 0 || missingCanonicalSpend);

  const decision = hasAttributedSignalWithoutSpend
    ? "observe"
    : deriveDecision({
        decisionRaw: null,
        roas,
        spend,
        profit,
      });

  const radarZone = hasAttributedSignalWithoutSpend
    ? "keep_watching"
    : normalizeZone({
        radarZoneRaw: null,
        decision,
        profit,
      });

  const reason = hasAttributedSignalWithoutSpend
    ? "Sinal atribuido detectado, mas o gasto canonico da janela ainda nao foi consolidado."
    : buildReason({
        decision,
        roas,
        profit,
        source: baseRow.source,
      });
  const explanation = reason;
  const confidenceContract = deriveContractConfidence({
    decision,
    rawConfidenceScore:
      attrRow.confidenceScore > 0 ? attrRow.confidenceScore : baseRow.confidenceScore,
    rawConfidence: attrRow.confidence ?? baseRow.confidence,
    source: baseRow.source,
    missingCanonicalSpend,
  });

  return {
    ...baseRow,
    revenue,
    spend,
    roas,
    conversions,
    profit,
    decision,
    action: decision,
    radarZone,
    reason,
    explanation,
    confidence: confidenceContract.confidence,
    confidenceScore: confidenceContract.confidenceScore,
    missingCanonicalSpend,
  };
}

function toServingRow(raw: RawRow): ServingRadarRow | null {
  const spend = toNumber(raw.spend ?? raw.investment_7d);
  const revenue = toNumber(raw.revenue_attributed ?? raw.revenue_7d);
  const conversions = toNumber(
    raw.conversions ??
      raw.conversions_30d ??
      raw.total_conversions ??
      raw.orders_count
  );
  const roas = toNumber(raw.roas ?? raw.roi);
  const profit = toNumber(raw.profit_7d);
  const decision = deriveDecision({
    decisionRaw: raw.decision,
    roas,
    spend,
    profit,
  });
  const radarZone = normalizeZone({
    radarZoneRaw: raw.radar_zone,
    decision,
    profit,
  });

  const adId =
    toText(raw.external_ad_id) ??
    toText(raw.ad_account_id) ??
    toText(raw.account_ref) ??
    toText(raw.ad_id);

  if (!adId) {
    return null;
  }

  const reason = buildReason({
    decision,
    roas,
    profit,
    source: "ad_profit_radar",
  });
  const confidenceContract = deriveContractConfidence({
    decision,
    rawConfidenceScore: raw.confidence_score,
    rawConfidence: raw.confidence,
    source: "ad_profit_radar",
    missingCanonicalSpend: false,
  });

  return {
    adId,
    campaignId: toText(raw.campaign_id),
    spend,
    revenue,
    conversions,
    profit,
    roas,
    action: decision,
    decision,
    radarZone,
    reason,
    explanation: reason,
    confidence: confidenceContract.confidence,
    confidenceScore: confidenceContract.confidenceScore,
    source: "ad_profit_radar",
    missingCanonicalSpend: false,
    hasActiveTrackingLink: null,
    collectionState: "unknown",
  };
}

function extractTrackingIdFromLegacyExternalOrderId(
  externalOrderId: string | null
): string | null {
  if (!externalOrderId) {
    return null;
  }

  if (!externalOrderId.startsWith("trk:")) {
    return null;
  }

  const candidate = externalOrderId.slice(4).trim();
  return candidate.length > 0 ? candidate : null;
}

async function fetchCanonicalSpend30dByAdId(params: {
  supabase: SupabaseClient;
  tenantId: string;
  adIds: string[];
}): Promise<Map<string, number>> {
  const { supabase, tenantId, adIds } = params;

  if (adIds.length === 0) {
    return new Map();
  }

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - 29);
  const cutoffDate = cutoff.toISOString().slice(0, 10);

  const spendByAdId = new Map<string, number>();

  const addRows = (rows: RawRow[], fillOnlyMissing: boolean) => {
    for (const row of rows) {
      const adId = toText(row.ad_id);
      if (!adId) {
        continue;
      }

      const spend = toNumber(row.spend);
      if (fillOnlyMissing) {
        const current = spendByAdId.get(adId) ?? 0;
        if (current <= 0 && spend > 0) {
          spendByAdId.set(adId, spend);
        }
        continue;
      }

      spendByAdId.set(adId, (spendByAdId.get(adId) ?? 0) + spend);
    }
  };

  const adMetricsDaily = await supabase
    .from("ad_metrics_daily")
    .select("ad_id,spend,date")
    .eq("tenant_id", tenantId)
    .in("ad_id", adIds)
    .gte("date", cutoffDate);

  if (!adMetricsDaily.error) {
    addRows((adMetricsDaily.data ?? []) as unknown as RawRow[], false);
  }

  // Legacy compatibility fallback: only fill gaps where canonical ad_metrics_daily has no spend yet.
  const adSpendDaily = await supabase
    .from("ad_spend_daily")
    .select("ad_id,spend,date")
    .eq("tenant_id", tenantId)
    .in("ad_id", adIds)
    .gte("date", cutoffDate);

  if (!adSpendDaily.error) {
    addRows((adSpendDaily.data ?? []) as unknown as RawRow[], true);
  }

  return spendByAdId;
}

async function fetchRadarBaseRows(params: {
  supabase: SupabaseClient;
  tenantId: string;
  limit: number;
}): Promise<{ rows: ServingRadarRow[]; error: string | null; mode: string }> {
  const { supabase, tenantId, limit } = params;

  const selectAttempts = [
    {
      mode: "ad_level_v1",
      select: "external_ad_id,campaign_id,spend,revenue_attributed,profit_7d,roas,decision,radar_zone",
      order: "spend",
    },
    {
      mode: "account_level_v1",
      select: "ad_account_id,account_ref,investment_7d,revenue_7d,profit_7d,roi,confidence_score",
      order: "investment_7d",
    },
  ];

  let lastSchemaError: string | null = null;

  for (const attempt of selectAttempts) {
    const { data, error } = await supabase
      .from("ad_profit_radar")
      .select(attempt.select)
      .eq("tenant_id", tenantId)
      .order(attempt.order, { ascending: false })
      .limit(limit);

    if (error) {
      if (isSchemaCompatibilityError(error)) {
        lastSchemaError = error.message;
        continue;
      }

      return { rows: [], error: error.message, mode: attempt.mode };
    }

    const rows = ((data ?? []) as unknown as RawRow[])
      .map(toServingRow)
      .filter((row): row is ServingRadarRow => row !== null);

    return { rows, error: null, mode: attempt.mode };
  }

  return {
    rows: [],
    error: lastSchemaError ?? "Unable to query ad_profit_radar with supported schemas.",
    mode: "none",
  };
}

async function fetchAttributedRows(params: {
  supabase: SupabaseClient;
  tenantId: string;
  limit: number;
}): Promise<{
  rows: ServingRadarRow[];
  metrics: AttributionMergeMetrics;
  error: string | null;
}> {
  const { supabase, tenantId, limit } = params;

  const selectAttempts = [
    "external_ad_id,order_id,tracking_id,attributed_revenue,action,decision,explanation,reason,confidence,confidence_score,metadata",
    "external_ad_id,order_id,tracking_id,metadata",
  ];

  let attributions: unknown[] | null = null;
  let attributionError: PostgrestError | null = null;
  for (const select of selectAttempts) {
    const result = await supabase
      .from("attribution_results")
      .select(select)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (result.error) {
      if (isSchemaCompatibilityError(result.error)) {
        attributionError = result.error;
        continue;
      }

      attributionError = result.error;
      break;
    }

    attributions = (result.data ?? []) as unknown[];
    attributionError = null;
    break;
  }

  if (attributionError) {
    return {
      rows: [],
      metrics: {
        totalRows: 0,
        canonicalTrackingRows: 0,
        fallbackTrackingRows: 0,
        missingTrackingRows: 0,
        canonicalSpendMissingRows: 0,
        mismatchRevenueRows: 0,
      },
      error: attributionError.message,
    };
  }

  const attributionRows = (attributions ?? []) as Array<{
    external_ad_id?: string | null;
    order_id?: string | null;
    tracking_id?: string | null;
    attributed_revenue?: number | string | null;
    action?: string | null;
    decision?: string | null;
    explanation?: string | null;
    reason?: string | null;
    confidence?: string | null;
    confidence_score?: number | string | null;
    metadata?: unknown;
  }>;

  const orderIds = attributionRows
    .map((row) => toText(row.order_id))
    .filter((value): value is string => value !== null);

  if (orderIds.length === 0) {
    return {
      rows: [],
      metrics: {
        totalRows: 0,
        canonicalTrackingRows: 0,
        fallbackTrackingRows: 0,
        missingTrackingRows: 0,
        canonicalSpendMissingRows: 0,
        mismatchRevenueRows: 0,
      },
      error: null,
    };
  }

  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id,revenue,order_value,tracking_id,external_order_id")
    .in("id", orderIds);

  if (ordersError) {
    return {
      rows: [],
      metrics: {
        totalRows: 0,
        canonicalTrackingRows: 0,
        fallbackTrackingRows: 0,
        missingTrackingRows: 0,
        canonicalSpendMissingRows: 0,
        mismatchRevenueRows: 0,
      },
      error: ordersError.message,
    };
  }

  const ordersById = new Map<
    string,
    {
      trackingId: string | null;
      externalOrderId: string | null;
      orderRevenue: number;
    }
  >();
  for (const rawOrder of (orders ?? []) as unknown as RawRow[]) {
    const id = toText(rawOrder.id);
    if (!id) {
      continue;
    }

    ordersById.set(id, {
      trackingId: toText(rawOrder.tracking_id),
      externalOrderId: toText(rawOrder.external_order_id),
      orderRevenue: toNumber(rawOrder.revenue ?? rawOrder.order_value),
    });
  }

  const metrics: AttributionMergeMetrics = {
    totalRows: 0,
    canonicalTrackingRows: 0,
    fallbackTrackingRows: 0,
    missingTrackingRows: 0,
    canonicalSpendMissingRows: 0,
    mismatchRevenueRows: 0,
  };

  const adIdsFromAttribution = Array.from(
    new Set(
      attributionRows
        .map((row) => toText(row.external_ad_id))
        .filter((value): value is string => value !== null && isUuid(value))
    )
  );

  const adSpendByAdId = await fetchCanonicalSpend30dByAdId({
    supabase,
    tenantId,
    adIds: adIdsFromAttribution,
  });

  const aggregate = new Map<
    string,
    {
      revenue: number;
      conversions: number;
      spend: number;
      revenueByOrderId: Map<string, number>;
      decisionRaw: string | null;
      explanationRaw: string | null;
      confidenceRaw: string | null;
      confidenceScoreRaw: number | string | null;
    }
  >();
  const mismatchStateByAdOrder = new Map<
    string,
    {
      hasOrderRevenuePositive: boolean;
      hasAttributedNonPositive: boolean;
      hasEffectivePositive: boolean;
    }
  >();
  for (const row of attributionRows) {
    const adId = toText(row.external_ad_id);
    const orderId = toText(row.order_id);
    if (!adId || !orderId) {
      continue;
    }

    const order = ordersById.get(orderId);
    const attributedRevenue = toNumber(row.attributed_revenue);
    const orderRevenue = order?.orderRevenue ?? 0;
    const revenueForServing =
      attributedRevenue > 0 ? attributedRevenue : orderRevenue;
    const canonicalTrackingId = toText(row.tracking_id);
    const fallbackTrackingId =
      order?.trackingId ??
      extractTrackingIdFromLegacyExternalOrderId(order?.externalOrderId ?? null);
    const effectiveTrackingId = canonicalTrackingId ?? fallbackTrackingId;

    metrics.totalRows += 1;
    const adOrderKey = `${adId}|${orderId}`;
    const mismatchState = mismatchStateByAdOrder.get(adOrderKey) ?? {
      hasOrderRevenuePositive: false,
      hasAttributedNonPositive: false,
      hasEffectivePositive: false,
    };
    mismatchState.hasOrderRevenuePositive =
      mismatchState.hasOrderRevenuePositive || orderRevenue > 0;
    mismatchState.hasAttributedNonPositive =
      mismatchState.hasAttributedNonPositive || attributedRevenue <= 0;
    mismatchState.hasEffectivePositive =
      mismatchState.hasEffectivePositive || attributedRevenue > 0 || revenueForServing > 0;
    mismatchStateByAdOrder.set(adOrderKey, mismatchState);

    if (canonicalTrackingId) {
      metrics.canonicalTrackingRows += 1;
    } else if (effectiveTrackingId) {
      metrics.fallbackTrackingRows += 1;
    } else {
      metrics.missingTrackingRows += 1;
    }

    const existing = aggregate.get(adId);
    if (existing) {
      const existingRevenueForOrder = existing.revenueByOrderId.get(orderId);
      if (existingRevenueForOrder == null) {
        existing.revenueByOrderId.set(orderId, revenueForServing);
        existing.revenue += revenueForServing;
        if (revenueForServing >= 0) {
          existing.conversions += 1;
        }
      } else if (revenueForServing > existingRevenueForOrder) {
        existing.revenue += revenueForServing - existingRevenueForOrder;
        existing.revenueByOrderId.set(orderId, revenueForServing);
      }
      if (!existing.decisionRaw) {
        existing.decisionRaw =
          normalizeDecisionValue(row.action) ?? normalizeDecisionValue(row.decision);
      }
      if (!existing.explanationRaw) {
        existing.explanationRaw =
          toText(row.explanation) ??
          toText(row.reason) ??
          explanationFromMetadata(row.metadata);
      }
      if (!existing.confidenceRaw) {
        existing.confidenceRaw = toText(row.confidence);
      }
      if (existing.confidenceScoreRaw == null) {
        existing.confidenceScoreRaw = row.confidence_score ?? null;
      }
      continue;
    }

    aggregate.set(adId, {
      revenue: revenueForServing,
      conversions: revenueForServing >= 0 ? 1 : 0,
      spend: adSpendByAdId.get(adId) ?? 0,
      revenueByOrderId: new Map([[orderId, revenueForServing]]),
      decisionRaw:
        normalizeDecisionValue(row.action) ?? normalizeDecisionValue(row.decision),
      explanationRaw:
        toText(row.explanation) ??
        toText(row.reason) ??
        explanationFromMetadata(row.metadata),
      confidenceRaw: toText(row.confidence),
      confidenceScoreRaw: row.confidence_score ?? null,
    });
  }

  metrics.mismatchRevenueRows = Array.from(mismatchStateByAdOrder.values()).filter(
    (state) =>
      state.hasOrderRevenuePositive &&
      state.hasAttributedNonPositive &&
      !state.hasEffectivePositive
  ).length;

  const rows: ServingRadarRow[] = [];
  for (const [adId, aggregateMetrics] of aggregate.entries()) {
    const missingCanonicalSpend =
      (aggregateMetrics.revenue > 0 || aggregateMetrics.conversions > 0) &&
      aggregateMetrics.spend <= 0;

    const fallbackDecision = deriveDecision({
      decisionRaw: aggregateMetrics.decisionRaw,
      roas: 0,
      spend: 0,
      profit: aggregateMetrics.revenue,
    });
    const decision = missingCanonicalSpend ? "observe" : fallbackDecision;
    const radarZone = normalizeZone({
      radarZoneRaw: null,
      decision,
      profit: aggregateMetrics.revenue,
    });

    const reason = missingCanonicalSpend
      ? "Sinal atribuido detectado, mas o gasto canonico da janela ainda nao foi consolidado."
      : buildReason({
          decision,
          roas: 0,
          profit: aggregateMetrics.revenue,
          source: "attribution_results",
        });
    const explanation = aggregateMetrics.explanationRaw ?? reason;
    const confidenceContract = deriveContractConfidence({
      decision,
      rawConfidenceScore: aggregateMetrics.confidenceScoreRaw,
      rawConfidence: aggregateMetrics.confidenceRaw,
      source: "attribution_results",
      missingCanonicalSpend,
    });

    rows.push({
      adId,
      campaignId: null,
      spend: aggregateMetrics.spend,
      revenue: aggregateMetrics.revenue,
      conversions: aggregateMetrics.conversions,
      profit: aggregateMetrics.revenue,
      roas:
        aggregateMetrics.spend > 0
          ? aggregateMetrics.revenue / aggregateMetrics.spend
          : 0,
      action: decision,
      decision,
      radarZone,
      reason,
      explanation,
      confidence: confidenceContract.confidence,
      confidenceScore: confidenceContract.confidenceScore,
      source: "attribution_results",
      missingCanonicalSpend,
      hasActiveTrackingLink: null,
      collectionState: "unknown",
    });

    if (missingCanonicalSpend) {
      // Explicit operational signal: attributed performance exists without canonical spend in the 30d window.
      metrics.canonicalSpendMissingRows += 1;
    }
  }

  return { rows, metrics, error: null };
}

async function fetchAttributionTrackingHealth(params: {
  supabase: SupabaseClient;
  tenantId: string;
}): Promise<{ row: AttributionTrackingHealthRow | null; error: string | null }> {
  const { supabase, tenantId } = params;

  const { data, error } = await supabase
    .from("attribution_tracking_health_v")
    .select(
      "attribution_total,attribution_with_tracking_id,attribution_without_tracking_id,broken_attribution_count"
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) {
    if (isSchemaCompatibilityError(error)) {
      return { row: null, error: null };
    }

    return { row: null, error: error.message };
  }

  return {
    row: (data ?? null) as AttributionTrackingHealthRow | null,
    error: null,
  };
}

export async function fetchServingRadarRows(params: {
  supabase: SupabaseClient;
  tenantId: string;
  limit: number;
}): Promise<{
  rows: ServingRadarRow[];
  mode: string;
  warning: string | null;
  error: string | null;
}> {
  const { supabase, tenantId, limit } = params;

  const base = await fetchRadarBaseRows({ supabase, tenantId, limit });
  if (base.error) {
    return { rows: [], mode: base.mode, warning: null, error: base.error };
  }

  const attributed = await fetchAttributedRows({ supabase, tenantId, limit: Math.max(limit * 5, 200) });
  const health = await fetchAttributionTrackingHealth({ supabase, tenantId });

  const warningParts: string[] = [];

  if (attributed.error) {
    warningParts.push(
      `Unable to enrich radar rows from attribution_results: ${attributed.error}`
    );
  }

  if (!attributed.error && attributed.metrics.fallbackTrackingRows > 0) {
    warningParts.push(
      `Attribution fallback legado em uso para ${attributed.metrics.fallbackTrackingRows} linhas sem tracking_id canônico.`
    );
  }

  if (!attributed.error && attributed.metrics.totalRows > 0) {
    warningParts.push(
      `Attribution merge: canonical=${attributed.metrics.canonicalTrackingRows}, fallback=${attributed.metrics.fallbackTrackingRows}, missing=${attributed.metrics.missingTrackingRows}.`
    );
  }

  if (!attributed.error && attributed.metrics.missingTrackingRows > 0) {
    warningParts.push(
      `Attribution sem tracking_id canônico nem fallback em ${attributed.metrics.missingTrackingRows} linhas.`
    );
  }

  if (!attributed.error && attributed.metrics.canonicalSpendMissingRows > 0) {
    warningParts.push(
      `Canonical spend missing for ${attributed.metrics.canonicalSpendMissingRows} attributed radar rows; investment_30d/roi_30d kept at 0 conservatively.`
    );
  }

  if (!attributed.error && attributed.metrics.mismatchRevenueRows > 0) {
    warningParts.push(
      `Revenue mismatch detected for ${attributed.metrics.mismatchRevenueRows} attributed rows: orders.revenue > 0 while attributed_revenue = 0.`
    );
  }

  if (health.error) {
    warningParts.push(
      `Unable to read attribution_tracking_health_v: ${health.error}`
    );
  } else if ((health.row?.broken_attribution_count ?? 0) > 0) {
    warningParts.push(
      `attribution_tracking_health_v indica ${health.row?.broken_attribution_count ?? 0} linhas quebradas de atribuição neste tenant.`
    );
  }

  const rowsByAdId = new Map<string, ServingRadarRow>();
  for (const row of base.rows) {
    rowsByAdId.set(row.adId, row);
  }

  if (!attributed.error) {
    for (const attrRow of attributed.rows) {
      const current = rowsByAdId.get(attrRow.adId);
      if (!current) {
        rowsByAdId.set(attrRow.adId, attrRow);
        continue;
      }

      rowsByAdId.set(attrRow.adId, mergeServingRows(current, attrRow));
    }
  }

  const mergedRows = Array.from(rowsByAdId.values());

  const trackingLinkEvidence = await fetchTrackingLinkEvidence({
    supabase,
    tenantId,
    rows: mergedRows,
  });

  if (trackingLinkEvidence.warning) {
    warningParts.push(trackingLinkEvidence.warning);
  }

  const classifiedRows = trackingLinkEvidence.schemaIncompatible
    ? mergedRows.map((row) => ({
        ...row,
        hasActiveTrackingLink: null,
        collectionState: "unknown" as const,
      }))
    : classifyRowsCollectionState({
        rows: mergedRows,
        evidence: trackingLinkEvidence.evidence,
      });

  return {
    rows: classifiedRows,
    mode: base.mode,
    warning: warningParts.length > 0 ? warningParts.join(" ") : null,
    error: null,
  };
}
