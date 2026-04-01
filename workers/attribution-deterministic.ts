import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

type OrderRow = {
  id: string;
  revenue: number | null;
  phonehash: string | null;
  trackingId: string | null;
  orderId: string | null;
  externalOrderId: string | null;
};

type EdgeRow = {
  sourceId: string;
  targetId: string | null;
  edgeType: string | null;
};

type ClickEventRow = {
  id: string;
  refcode: string | null;
  trackingLinkId: string | null;
};

type TrackingLinkRow = {
  id: string;
  adId: string | null;
  externalAdId: string | null;
  campaign: string | null;
  campaignId: string | null;
};

type EdgeLookupInput = {
  supabase: SupabaseClient;
  tenantId: string;
  edgeType: string;
  targetId: string;
};

type TrackingLinkLookupInput = {
  supabase: SupabaseClient;
  tenantId: string;
  refcode: string | null;
  trackingLinkId: string | null;
};

type InsertAttributionInput = {
  supabase: SupabaseClient;
  tenantId: string;
  orderId: string;
  externalAdId: string;
  campaignId: string | null;
  trackingId: string | null;
  explanation?: string;
};

type InsertAttributionResult =
  | { ok: true; inserted: true; fallbackUsed: boolean }
  | { ok: true; inserted: false; reason: string }
  | { ok: false; error: string };

const DETERMINISTIC_ENGINE_TYPE = "deterministic";
const DETERMINISTIC_ENGINE_VERSION = "1.0";
const DETERMINISTIC_EXPLANATION = "direct tracking link match";
const DIRECT_TRACKING_EXPLANATION = "direct tracking_id match via canonical orders";

function toNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function isSchemaCompatibilityError(error: PostgrestError): boolean {
  const code = (error.code ?? "").toUpperCase();

  if (code === "42P01" || code === "42703" || code === "PGRST204") {
    return true;
  }

  const message = `${error.message} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();
  return (
    message.includes("relation") ||
    message.includes("column") ||
    message.includes("does not exist") ||
    message.includes("could not find")
  );
}

function isUniqueViolation(error: PostgrestError): boolean {
  const code = (error.code ?? "").toUpperCase();
  return code === "23505";
}

function logStep(params: {
  step: string;
  orderId: string | null;
  result: string;
  reason?: string;
  details?: unknown;
}) {
  const payload: Record<string, unknown> = {
    step: params.step,
    orderId: params.orderId,
    result: params.result,
  };

  if (params.reason) {
    payload.reason = params.reason;
  }

  if (params.details !== undefined) {
    payload.details = params.details;
  }

  console.log(payload);
}

async function fetchOrders(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ orders: OrderRow[]; error: string | null }> {
  const selectAttempts: Array<{
    select: string;
    revenueField: "revenue" | "order_value" | null;
    phoneField: "phonehash" | "phone_hash" | null;
    orderIdField: "order_id" | null;
    externalOrderField: "external_order_id" | null;
  }> = [
    {
      select: "id, revenue, phonehash, tracking_id, order_id, external_order_id",
      revenueField: "revenue",
      phoneField: "phonehash",
      orderIdField: "order_id",
      externalOrderField: "external_order_id",
    },
    {
      select: "id, revenue, phone_hash, tracking_id, order_id, external_order_id",
      revenueField: "revenue",
      phoneField: "phone_hash",
      orderIdField: "order_id",
      externalOrderField: "external_order_id",
    },
    {
      select: "id, order_value, phonehash, tracking_id, order_id, external_order_id",
      revenueField: "order_value",
      phoneField: "phonehash",
      orderIdField: "order_id",
      externalOrderField: "external_order_id",
    },
    {
      select: "id, order_value, phone_hash, tracking_id, order_id, external_order_id",
      revenueField: "order_value",
      phoneField: "phone_hash",
      orderIdField: "order_id",
      externalOrderField: "external_order_id",
    },
    {
      select: "id, revenue, tracking_id, order_id, external_order_id",
      revenueField: "revenue",
      phoneField: null,
      orderIdField: "order_id",
      externalOrderField: "external_order_id",
    },
    {
      select: "id, order_value, tracking_id, order_id, external_order_id",
      revenueField: "order_value",
      phoneField: null,
      orderIdField: "order_id",
      externalOrderField: "external_order_id",
    },
    {
      select: "id, revenue",
      revenueField: "revenue",
      phoneField: null,
      orderIdField: null,
      externalOrderField: null,
    },
    {
      select: "id, order_value",
      revenueField: "order_value",
      phoneField: null,
      orderIdField: null,
      externalOrderField: null,
    },
    { select: "id", revenueField: null, phoneField: null, orderIdField: null, externalOrderField: null },
  ];

  const schemaErrors: string[] = [];

  for (const attempt of selectAttempts) {
    const { data, error } = await supabase
      .from("orders")
      .select(attempt.select)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true });

    if (error) {
      if (isSchemaCompatibilityError(error)) {
        schemaErrors.push(error.message);
        continue;
      }

      return { orders: [], error: error.message };
    }

    const rows = (data ?? []) as unknown as Array<Record<string, unknown>>;

    const orders = rows
      .map((row) => {
        const id = toNonEmptyString(row.id);

        if (!id) {
          return null;
        }

        const revenue =
          attempt.revenueField === null ? null : toNullableNumber(row[attempt.revenueField]);

        const phonehash =
          attempt.phoneField === null ? null : toNonEmptyString(row[attempt.phoneField]);

        const orderId =
          attempt.orderIdField === null ? null : toNonEmptyString(row[attempt.orderIdField]);

        const externalOrderId =
          attempt.externalOrderField === null
            ? null
            : toNonEmptyString(row[attempt.externalOrderField]);

        const trackingId = toNonEmptyString(row.tracking_id);

        return {
          id,
          revenue,
          phonehash,
          trackingId,
          orderId,
          externalOrderId,
        } as OrderRow;
      })
      .filter((row): row is OrderRow => row !== null);

    return { orders, error: null };
  }

  return {
    orders: [],
    error:
      schemaErrors.length > 0
        ? `Unable to query orders with known column sets: ${schemaErrors.join(" | ")}`
        : "Unable to query orders with known column sets.",
  };
}

function extractTrackingIdFromOrder(order: OrderRow): string | null {
  const candidates = [order.trackingId, order.externalOrderId];

  for (const candidate of candidates) {
    const normalized = toNonEmptyString(candidate);
    if (!normalized) {
      continue;
    }

    if (normalized.startsWith("trk:")) {
      const trackingId = normalized.slice(4).trim();
      if (trackingId.length > 0) {
        return trackingId;
      }
    }

    if (normalized.includes("-")) {
      return normalized;
    }
  }

  return null;
}

async function findTrackingSessionAd(params: {
  supabase: SupabaseClient;
  tenantId: string;
  trackingId: string;
}): Promise<{ adId: string | null; error: string | null }> {
  const { supabase, tenantId, trackingId } = params;

  const { data, error } = await supabase
    .from("tracking_sessions")
    .select("ad_id")
    .eq("tenant_id", tenantId)
    .eq("tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return { adId: null, error: error.message };
  }

  const row = (data ?? null) as { ad_id?: string | null } | null;
  return { adId: toNonEmptyString(row?.ad_id), error: null };
}

async function fetchPendingOrders(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ orders: OrderRow[]; error: string | null }> {
  const ordersResult = await fetchOrders(supabase, tenantId);

  if (ordersResult.error) {
    return { orders: [], error: ordersResult.error };
  }

  const allOrders = ordersResult.orders;

  if (allOrders.length === 0) {
    return { orders: [], error: null };
  }

  const orderIds = allOrders.map((order) => order.id);

  const { data: existingRows, error: existingError } = await supabase
    .from("attribution_results")
    .select("order_id")
    .eq("tenant_id", tenantId)
    .eq("engine_type", DETERMINISTIC_ENGINE_TYPE)
    .in("order_id", orderIds);

  if (existingError) {
    return { orders: [], error: existingError.message };
  }

  const existingOrderIds = new Set(
    ((existingRows ?? []) as Array<{ order_id?: string | null }>)
      .map((row) => toNonEmptyString(row.order_id))
      .filter((value): value is string => value !== null)
  );

  const pendingOrders = allOrders.filter((order) => !existingOrderIds.has(order.id));

  return {
    orders: pendingOrders,
    error: null,
  };
}

async function findEdgeByTarget(params: EdgeLookupInput): Promise<{ edge: EdgeRow | null; error: string | null }> {
  const { supabase, tenantId, edgeType, targetId } = params;

  const attempts: Array<{
    table: "identity_edges_spine" | "identity_edges";
    sourceField: "source_id" | "source_key";
    targetField: "target_id" | "target_key";
    edgeTypeField: "edge_type";
  }> = [
    {
      table: "identity_edges_spine",
      sourceField: "source_id",
      targetField: "target_id",
      edgeTypeField: "edge_type",
    },
    {
      table: "identity_edges",
      sourceField: "source_id",
      targetField: "target_id",
      edgeTypeField: "edge_type",
    },
    {
      table: "identity_edges_spine",
      sourceField: "source_key",
      targetField: "target_key",
      edgeTypeField: "edge_type",
    },
    {
      table: "identity_edges",
      sourceField: "source_key",
      targetField: "target_key",
      edgeTypeField: "edge_type",
    },
  ];

  const schemaErrors: string[] = [];

  for (const attempt of attempts) {
    const selectFields = `${attempt.sourceField}, ${attempt.targetField}, ${attempt.edgeTypeField}`;

    const { data, error } = await supabase
      .from(attempt.table)
      .select(selectFields)
      .eq("tenant_id", tenantId)
      .eq(attempt.edgeTypeField, edgeType)
      .eq(attempt.targetField, targetId)
      .limit(1)
      .maybeSingle();

    if (error) {
      if (isSchemaCompatibilityError(error)) {
        schemaErrors.push(error.message);
        continue;
      }

      return { edge: null, error: error.message };
    }

    if (!data) {
      continue;
    }

    const row = data as unknown as Record<string, unknown>;
    const sourceId = toNonEmptyString(row[attempt.sourceField]);

    if (!sourceId) {
      continue;
    }

    const resolvedTargetId = toNonEmptyString(row[attempt.targetField]);
    const resolvedEdgeType = toNonEmptyString(row[attempt.edgeTypeField]);

    return {
      edge: {
        sourceId,
        targetId: resolvedTargetId,
        edgeType: resolvedEdgeType,
      },
      error: null,
    };
  }

  if (schemaErrors.length > 0) {
    return {
      edge: null,
      error: `Unable to query identity edges with known schema: ${schemaErrors.join(" | ")}`,
    };
  }

  return { edge: null, error: null };
}

async function findEdgeByTargetWithEdgeTypeFallback(params: {
  supabase: SupabaseClient;
  tenantId: string;
  edgeTypes: string[];
  targetId: string;
}): Promise<{ edge: EdgeRow | null; edgeTypeTried: string | null; error: string | null }> {
  const { supabase, tenantId, edgeTypes, targetId } = params;

  const errors: string[] = [];

  for (const edgeType of edgeTypes) {
    const result = await findEdgeByTarget({
      supabase,
      tenantId,
      edgeType,
      targetId,
    });

    if (result.error) {
      errors.push(`${edgeType}: ${result.error}`);
      continue;
    }

    if (result.edge) {
      return {
        edge: result.edge,
        edgeTypeTried: edgeType,
        error: null,
      };
    }
  }

  if (errors.length > 0) {
    return {
      edge: null,
      edgeTypeTried: null,
      error: errors.join(" | "),
    };
  }

  return {
    edge: null,
    edgeTypeTried: null,
    error: null,
  };
}

async function findClickEvent(params: {
  supabase: SupabaseClient;
  tenantId: string;
  clickId: string;
}): Promise<{ clickEvent: ClickEventRow | null; error: string | null }> {
  const { supabase, tenantId, clickId } = params;

  const attempts: Array<{
    table: "clickevents" | "click_events";
    select: string;
    refcodeField: "refcode" | null;
    trackingLinkField: "tracking_link_id" | null;
  }> = [
    {
      table: "clickevents",
      select: "id, refcode, tracking_link_id",
      refcodeField: "refcode",
      trackingLinkField: "tracking_link_id",
    },
    {
      table: "click_events",
      select: "id, refcode, tracking_link_id",
      refcodeField: "refcode",
      trackingLinkField: "tracking_link_id",
    },
    {
      table: "clickevents",
      select: "id, refcode",
      refcodeField: "refcode",
      trackingLinkField: null,
    },
    {
      table: "click_events",
      select: "id, refcode",
      refcodeField: "refcode",
      trackingLinkField: null,
    },
    {
      table: "click_events",
      select: "id, tracking_link_id",
      refcodeField: null,
      trackingLinkField: "tracking_link_id",
    },
  ];

  const schemaErrors: string[] = [];

  for (const attempt of attempts) {
    const { data, error } = await supabase
      .from(attempt.table)
      .select(attempt.select)
      .eq("tenant_id", tenantId)
      .eq("id", clickId)
      .limit(1)
      .maybeSingle();

    if (error) {
      if (isSchemaCompatibilityError(error)) {
        schemaErrors.push(error.message);
        continue;
      }

      return { clickEvent: null, error: error.message };
    }

    if (!data) {
      continue;
    }

    const row = data as unknown as Record<string, unknown>;
    const id = toNonEmptyString(row.id);

    if (!id) {
      continue;
    }

    const refcode = attempt.refcodeField
      ? toNonEmptyString(row[attempt.refcodeField])
      : null;

    const trackingLinkId = attempt.trackingLinkField
      ? toNonEmptyString(row[attempt.trackingLinkField])
      : null;

    return {
      clickEvent: {
        id,
        refcode,
        trackingLinkId,
      },
      error: null,
    };
  }

  if (schemaErrors.length > 0) {
    return {
      clickEvent: null,
      error: `Unable to query click event with known schema: ${schemaErrors.join(" | ")}`,
    };
  }

  return {
    clickEvent: null,
    error: null,
  };
}

async function findTrackingLink(
  params: TrackingLinkLookupInput
): Promise<{ trackingLink: TrackingLinkRow | null; error: string | null }> {
  const { supabase, tenantId, refcode, trackingLinkId } = params;

  const refcodeAttempts: Array<{
    lookupField: "refcode" | "link_code";
    select: string;
  }> = [
    { lookupField: "refcode", select: "id, ad_id, external_ad_id, campaign, campaign_id" },
    { lookupField: "link_code", select: "id, ad_id, external_ad_id, campaign, campaign_id" },
    { lookupField: "refcode", select: "id, ad_id, external_ad_id, campaign" },
    { lookupField: "link_code", select: "id, ad_id, external_ad_id, campaign" },
    { lookupField: "link_code", select: "id, ad_id, external_ad_id, campaign_id" },
    { lookupField: "refcode", select: "id, ad_id, campaign, campaign_id" },
    { lookupField: "link_code", select: "id, ad_id, campaign, campaign_id" },
    { lookupField: "refcode", select: "id, ad_id, campaign_id" },
    { lookupField: "link_code", select: "id, ad_id, campaign_id" },
    { lookupField: "refcode", select: "id, ad_id" },
    { lookupField: "link_code", select: "id, ad_id" },
  ];

  const byIdSelectAttempts = [
    "id, ad_id, external_ad_id, campaign, campaign_id",
    "id, ad_id, external_ad_id, campaign",
    "id, ad_id, external_ad_id, campaign_id",
    "id, ad_id, campaign, campaign_id",
    "id, ad_id, campaign",
    "id, ad_id, campaign_id",
    "id, ad_id",
    "id, external_ad_id",
  ];

  const schemaErrors: string[] = [];

  if (refcode) {
    for (const attempt of refcodeAttempts) {
      const { data, error } = await supabase
        .from("tracking_links")
        .select(attempt.select)
        .eq("tenant_id", tenantId)
        .eq(attempt.lookupField, refcode)
        .limit(1)
        .maybeSingle();

      if (error) {
        if (isSchemaCompatibilityError(error)) {
          schemaErrors.push(error.message);
          continue;
        }

        return { trackingLink: null, error: error.message };
      }

      if (!data) {
        continue;
      }

      const row = data as unknown as Record<string, unknown>;
      const id = toNonEmptyString(row.id);

      if (!id) {
        continue;
      }

      return {
        trackingLink: {
          id,
          adId: toNonEmptyString(row.ad_id),
          externalAdId: toNonEmptyString(row.external_ad_id),
          campaign: toNonEmptyString(row.campaign),
          campaignId: toNonEmptyString(row.campaign_id),
        },
        error: null,
      };
    }
  }

  if (trackingLinkId) {
    for (const select of byIdSelectAttempts) {
      const { data, error } = await supabase
        .from("tracking_links")
        .select(select)
        .eq("tenant_id", tenantId)
        .eq("id", trackingLinkId)
        .limit(1)
        .maybeSingle();

      if (error) {
        if (isSchemaCompatibilityError(error)) {
          schemaErrors.push(error.message);
          continue;
        }

        return { trackingLink: null, error: error.message };
      }

      if (!data) {
        continue;
      }

      const row = data as unknown as Record<string, unknown>;
      const id = toNonEmptyString(row.id);

      if (!id) {
        continue;
      }

      return {
        trackingLink: {
          id,
          adId: toNonEmptyString(row.ad_id),
          externalAdId: toNonEmptyString(row.external_ad_id),
          campaign: toNonEmptyString(row.campaign),
          campaignId: toNonEmptyString(row.campaign_id),
        },
        error: null,
      };
    }
  }

  if (schemaErrors.length > 0) {
    return {
      trackingLink: null,
      error: `Unable to query tracking links with known schema: ${schemaErrors.join(" | ")}`,
    };
  }

  return {
    trackingLink: null,
    error: null,
  };
}

async function insertDeterministicAttribution(
  params: InsertAttributionInput
): Promise<InsertAttributionResult> {
  const { supabase, tenantId, orderId, externalAdId, campaignId, trackingId } = params;
  const explanation = toNonEmptyString(params.explanation) ?? DETERMINISTIC_EXPLANATION;

  const { data: existingRow, error: existingError } = await supabase
    .from("attribution_results")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("order_id", orderId)
    .eq("engine_type", DETERMINISTIC_ENGINE_TYPE)
    .limit(1)
    .maybeSingle();

  if (existingError) {
    return { ok: false, error: existingError.message };
  }

  if (existingRow) {
    return { ok: true, inserted: false, reason: "already_exists" };
  }

  const fullPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    order_id: orderId,
    engine_type: DETERMINISTIC_ENGINE_TYPE,
    engine_version: DETERMINISTIC_ENGINE_VERSION,
    external_ad_id: externalAdId,
    campaign_id: campaignId,
    credit: 1,
    confidence_score: 1,
    tracking_id: trackingId,
    explanation,
  };

  const { error: insertFullError } = await supabase
    .from("attribution_results")
    .insert(fullPayload);

  if (!insertFullError) {
    return { ok: true, inserted: true, fallbackUsed: false };
  }

  if (isUniqueViolation(insertFullError)) {
    return { ok: true, inserted: false, reason: "already_exists" };
  }

  const fallbackWithCampaignPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    order_id: orderId,
    engine_type: DETERMINISTIC_ENGINE_TYPE,
    external_ad_id: externalAdId,
    campaign_id: campaignId,
    credit: 1,
    confidence_score: 1,
    tracking_id: trackingId,
    metadata: {
      engine_version: DETERMINISTIC_ENGINE_VERSION,
      campaign_id: campaignId,
      explanation,
    },
  };

  const { error: insertFallbackWithCampaignError } = await supabase
    .from("attribution_results")
    .insert(fallbackWithCampaignPayload);

  if (!insertFallbackWithCampaignError) {
    return { ok: true, inserted: true, fallbackUsed: true };
  }

  if (isUniqueViolation(insertFallbackWithCampaignError)) {
    return { ok: true, inserted: false, reason: "already_exists" };
  }

  const fallbackPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    order_id: orderId,
    engine_type: DETERMINISTIC_ENGINE_TYPE,
    external_ad_id: externalAdId,
    credit: 1,
    confidence_score: 1,
    tracking_id: trackingId,
    metadata: {
      engine_version: DETERMINISTIC_ENGINE_VERSION,
      campaign_id: campaignId,
      explanation,
    },
  };

  const { error: insertFallbackError } = await supabase
    .from("attribution_results")
    .insert(fallbackPayload);

  if (!insertFallbackError) {
    return { ok: true, inserted: true, fallbackUsed: true };
  }

  if (isUniqueViolation(insertFallbackError)) {
    return { ok: true, inserted: false, reason: "already_exists" };
  }

  return {
    ok: false,
    error: `full_insert=${insertFullError.message}; fallback_with_campaign_insert=${insertFallbackWithCampaignError.message}; fallback_insert=${insertFallbackError.message}`,
  };
}

export async function runDeterministicAttribution(
  tenantId: string
): Promise<{ inserted: number; skipped: number }> {
  const normalizedTenantId = tenantId.trim();

  if (!normalizedTenantId) {
    throw new Error("tenantId is required");
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    throw new Error("Supabase admin client is not configured");
  }

  const pendingOrdersResult = await fetchPendingOrders(supabase, normalizedTenantId);

  if (pendingOrdersResult.error) {
    throw new Error(`Failed to load pending orders: ${pendingOrdersResult.error}`);
  }

  const pendingOrders = pendingOrdersResult.orders;

  logStep({
    step: "fetch_pending_orders",
    orderId: null,
    result: "ok",
    details: {
      tenantId: normalizedTenantId,
      count: pendingOrders.length,
      revenue_source: "orders",
    },
  });

  let inserted = 0;
  let skipped = 0;

  for (const order of pendingOrders) {
    const orderId = order.id;

    logStep({
      step: "order_start",
      orderId,
      result: "processing",
      details: {
        revenue: order.revenue,
        phonehash: order.phonehash,
        order_id: order.orderId,
        external_order_id: order.externalOrderId,
      },
    });

    const directTrackingId = extractTrackingIdFromOrder(order);

    if (directTrackingId) {
      const directSessionResult = await findTrackingSessionAd({
        supabase,
        tenantId: normalizedTenantId,
        trackingId: directTrackingId,
      });

      if (directSessionResult.error) {
        logStep({
          step: "tracking_id_direct",
          orderId,
          result: "error",
          reason: directSessionResult.error,
        });
      } else if (directSessionResult.adId) {
        const directInsertResult = await insertDeterministicAttribution({
          supabase,
          tenantId: normalizedTenantId,
          orderId,
          externalAdId: directSessionResult.adId,
          campaignId: null,
          trackingId: directTrackingId,
          explanation: DIRECT_TRACKING_EXPLANATION,
        });

        if (directInsertResult.ok && directInsertResult.inserted) {
          inserted += 1;
          logStep({
            step: "tracking_id_direct",
            orderId,
            result: "inserted",
            details: {
              trackingId: directTrackingId,
              externalAdId: directSessionResult.adId,
            },
          });
          continue;
        }

        if (directInsertResult.ok && !directInsertResult.inserted) {
          skipped += 1;
          logStep({
            step: "tracking_id_direct",
            orderId,
            result: "skipped",
            reason: directInsertResult.reason,
            details: {
              trackingId: directTrackingId,
            },
          });
          continue;
        }

        skipped += 1;
        logStep({
          step: "tracking_id_direct",
          orderId,
          result: "skipped",
          reason: directInsertResult.error,
          details: {
            trackingId: directTrackingId,
          },
        });
        continue;
      } else {
        logStep({
          step: "tracking_id_direct",
          orderId,
          result: "not_found",
          details: {
            trackingId: directTrackingId,
          },
        });
      }
    }

    const phoneToClickEdgeResult = await findEdgeByTargetWithEdgeTypeFallback({
      supabase,
      tenantId: normalizedTenantId,
      edgeTypes: ["phone-order", "phone_order"],
      targetId: orderId,
    });

    if (phoneToClickEdgeResult.error) {
      skipped += 1;
      logStep({
        step: "edge_phone_order",
        orderId,
        result: "skipped",
        reason: phoneToClickEdgeResult.error,
      });
      continue;
    }

    if (!phoneToClickEdgeResult.edge) {
      skipped += 1;
      logStep({
        step: "edge_phone_order",
        orderId,
        result: "skipped",
        reason: "phone-order edge not found",
      });
      continue;
    }

    logStep({
      step: "edge_phone_order",
      orderId,
      result: "found",
      details: {
        sourceId: phoneToClickEdgeResult.edge.sourceId,
        edgeType: phoneToClickEdgeResult.edgeTypeTried,
      },
    });

    const clickToTrackingEdgeResult = await findEdgeByTargetWithEdgeTypeFallback({
      supabase,
      tenantId: normalizedTenantId,
      edgeTypes: ["click-phone", "click_phone"],
      targetId: phoneToClickEdgeResult.edge.sourceId,
    });

    if (clickToTrackingEdgeResult.error) {
      skipped += 1;
      logStep({
        step: "edge_click_phone",
        orderId,
        result: "skipped",
        reason: clickToTrackingEdgeResult.error,
      });
      continue;
    }

    if (!clickToTrackingEdgeResult.edge) {
      skipped += 1;
      logStep({
        step: "edge_click_phone",
        orderId,
        result: "skipped",
        reason: "click-phone edge not found",
      });
      continue;
    }

    const clickId = clickToTrackingEdgeResult.edge.sourceId;

    logStep({
      step: "edge_click_phone",
      orderId,
      result: "found",
      details: {
        clickId,
        edgeType: clickToTrackingEdgeResult.edgeTypeTried,
      },
    });

    const clickEventResult = await findClickEvent({
      supabase,
      tenantId: normalizedTenantId,
      clickId,
    });

    if (clickEventResult.error) {
      skipped += 1;
      logStep({
        step: "click_event_lookup",
        orderId,
        result: "skipped",
        reason: clickEventResult.error,
      });
      continue;
    }

    if (!clickEventResult.clickEvent) {
      skipped += 1;
      logStep({
        step: "click_event_lookup",
        orderId,
        result: "skipped",
        reason: "click event not found",
      });
      continue;
    }

    logStep({
      step: "click_event_lookup",
      orderId,
      result: "found",
      details: {
        clickEventId: clickEventResult.clickEvent.id,
        hasRefcode: Boolean(clickEventResult.clickEvent.refcode),
      },
    });

    const trackingLinkResult = await findTrackingLink({
      supabase,
      tenantId: normalizedTenantId,
      refcode: clickEventResult.clickEvent.refcode,
      trackingLinkId: clickEventResult.clickEvent.trackingLinkId,
    });

    if (trackingLinkResult.error) {
      skipped += 1;
      logStep({
        step: "tracking_link_lookup",
        orderId,
        result: "skipped",
        reason: trackingLinkResult.error,
      });
      continue;
    }

    if (!trackingLinkResult.trackingLink) {
      skipped += 1;
      logStep({
        step: "tracking_link_lookup",
        orderId,
        result: "skipped",
        reason: "tracking link not found",
      });
      continue;
    }

    const externalAdId =
      trackingLinkResult.trackingLink.adId ?? trackingLinkResult.trackingLink.externalAdId;

    if (!externalAdId) {
      skipped += 1;
      logStep({
        step: "tracking_link_lookup",
        orderId,
        result: "skipped",
        reason: "tracking link missing ad_id/external_ad_id",
      });
      continue;
    }

    const campaignId =
      trackingLinkResult.trackingLink.campaign ?? trackingLinkResult.trackingLink.campaignId;

    logStep({
      step: "tracking_link_lookup",
      orderId,
      result: "found",
      details: {
        trackingLinkId: trackingLinkResult.trackingLink.id,
        externalAdId,
        campaignId,
      },
    });

    const insertResult = await insertDeterministicAttribution({
      supabase,
      tenantId: normalizedTenantId,
      orderId,
      externalAdId,
      campaignId,
      trackingId: directTrackingId,
    });

    if (!insertResult.ok) {
      skipped += 1;
      logStep({
        step: "insert_attribution",
        orderId,
        result: "skipped",
        reason: insertResult.error,
      });
      continue;
    }

    if (!insertResult.inserted) {
      skipped += 1;
      logStep({
        step: "insert_attribution",
        orderId,
        result: "skipped",
        reason: insertResult.reason,
      });
      continue;
    }

    inserted += 1;

    logStep({
      step: "insert_attribution",
      orderId,
      result: "inserted",
      details: {
        fallbackUsed: insertResult.fallbackUsed,
      },
    });
  }

  return { inserted, skipped };
}
