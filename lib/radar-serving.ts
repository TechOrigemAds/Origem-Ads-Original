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
  profit: number;
  roas: number;
  decision: string;
  radarZone: RadarZone;
  reason: string;
  source: "ad_profit_radar" | "attribution_results";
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
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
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
  const direct = toText(params.decisionRaw)?.toLowerCase();
  if (direct) {
    return direct;
  }

  if (params.spend <= 0) {
    return params.profit > 0 ? "adjust" : "observe";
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

function toServingRow(raw: RawRow): ServingRadarRow | null {
  const spend = toNumber(raw.spend ?? raw.investment_7d);
  const revenue = toNumber(raw.revenue_attributed ?? raw.revenue_7d);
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

  return {
    adId,
    campaignId: toText(raw.campaign_id),
    spend,
    revenue,
    profit,
    roas,
    decision,
    radarZone,
    reason: buildReason({
      decision,
      roas,
      profit,
      source: "ad_profit_radar",
    }),
    source: "ad_profit_radar",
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

  const { data: attributions, error: attributionError } = await supabase
    .from("attribution_results")
    .select("external_ad_id,order_id,tracking_id")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (attributionError) {
    return {
      rows: [],
      metrics: {
        totalRows: 0,
        canonicalTrackingRows: 0,
        fallbackTrackingRows: 0,
        missingTrackingRows: 0,
      },
      error: attributionError.message,
    };
  }

  const attributionRows = (attributions ?? []) as Array<{
    external_ad_id?: string | null;
    order_id?: string | null;
    tracking_id?: string | null;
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
      },
      error: ordersError.message,
    };
  }

  const ordersById = new Map<
    string,
    { revenue: number; trackingId: string | null; externalOrderId: string | null }
  >();
  for (const rawOrder of (orders ?? []) as unknown as RawRow[]) {
    const id = toText(rawOrder.id);
    if (!id) {
      continue;
    }

    ordersById.set(id, {
      revenue: toNumber(rawOrder.revenue ?? rawOrder.order_value),
      trackingId: toText(rawOrder.tracking_id),
      externalOrderId: toText(rawOrder.external_order_id),
    });
  }

  const metrics: AttributionMergeMetrics = {
    totalRows: 0,
    canonicalTrackingRows: 0,
    fallbackTrackingRows: 0,
    missingTrackingRows: 0,
  };

  const aggregate = new Map<string, { revenue: number }>();
  for (const row of attributionRows) {
    const adId = toText(row.external_ad_id);
    const orderId = toText(row.order_id);
    if (!adId || !orderId) {
      continue;
    }

    const order = ordersById.get(orderId);
    const revenue = order?.revenue ?? 0;
    const canonicalTrackingId = toText(row.tracking_id);
    const fallbackTrackingId =
      order?.trackingId ??
      extractTrackingIdFromLegacyExternalOrderId(order?.externalOrderId ?? null);
    const effectiveTrackingId = canonicalTrackingId ?? fallbackTrackingId;

    metrics.totalRows += 1;
    if (canonicalTrackingId) {
      metrics.canonicalTrackingRows += 1;
    } else if (effectiveTrackingId) {
      metrics.fallbackTrackingRows += 1;
    } else {
      metrics.missingTrackingRows += 1;
    }

    const existing = aggregate.get(adId);
    if (existing) {
      existing.revenue += revenue;
      continue;
    }

    aggregate.set(adId, { revenue });
  }

  const rows: ServingRadarRow[] = [];
  for (const [adId, metrics] of aggregate.entries()) {
    const decision = deriveDecision({
      decisionRaw: null,
      roas: 0,
      spend: 0,
      profit: metrics.revenue,
    });
    const radarZone = normalizeZone({
      radarZoneRaw: null,
      decision,
      profit: metrics.revenue,
    });

    rows.push({
      adId,
      campaignId: null,
      spend: 0,
      revenue: metrics.revenue,
      profit: metrics.revenue,
      roas: 0,
      decision,
      radarZone,
      reason: buildReason({
        decision,
        roas: 0,
        profit: metrics.revenue,
        source: "attribution_results",
      }),
      source: "attribution_results",
    });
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

  if (health.error) {
    warningParts.push(
      `Unable to read attribution_tracking_health_v: ${health.error}`
    );
  } else if ((health.row?.broken_attribution_count ?? 0) > 0) {
    warningParts.push(
      `attribution_tracking_health_v indica ${health.row?.broken_attribution_count ?? 0} linhas quebradas de atribuição neste tenant.`
    );
  }

  if (attributed.error) {
    return {
      rows: base.rows,
      mode: base.mode,
      warning: warningParts.join(" "),
      error: null,
    };
  }

  const rowsByAdId = new Map<string, ServingRadarRow>();

  for (const row of base.rows) {
    rowsByAdId.set(row.adId, row);
  }

  for (const attrRow of attributed.rows) {
    if (!rowsByAdId.has(attrRow.adId)) {
      rowsByAdId.set(attrRow.adId, attrRow);
    }
  }

  return {
    rows: Array.from(rowsByAdId.values()),
    mode: base.mode,
    warning: warningParts.length > 0 ? warningParts.join(" ") : null,
    error: null,
  };
}
