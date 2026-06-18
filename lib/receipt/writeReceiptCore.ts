import { v4 as uuidv4 } from "uuid";
import type { SupabaseClient } from "@supabase/supabase-js";
import { writeCanonicalOrder } from "@/lib/orders/writeCanonicalOrder";

type SessionRow = {
  tenant_id: string;
  ad_id: string | null;
  expires_at: string | null;
  tracking_id: string;
  short_ref: string | null;
};

type InsertResult = {
  error: { code?: string; message: string } | null;
};

type RpcResult = {
  error: { message: string } | null;
};

type SelectQuery = {
  eq(column: string, value: string): SelectQuery;
  order(column: string, options: { ascending: boolean }): SelectQuery;
  limit(count: number): SelectQuery;
  maybeSingle(): PromiseLike<{ data: SessionRow | null; error: { message: string } | null }>;
};

export type WriteReceiptCoreSupabaseClient = {
  from(table: string): {
    select(columns: string): SelectQuery;
    insert(payload: Record<string, unknown>): PromiseLike<InsertResult>;
  };
  rpc(fn: string, params: Record<string, unknown>): PromiseLike<RpcResult>;
};

export type WriteReceiptCoreInput = {
  supabase: WriteReceiptCoreSupabaseClient;
  tenantId: string;
  trackingRef: string;
  revenue: number;
  currency: string;
  externalOrderId: string | null;
  productName: string | null;
  notes: string | null;
};

export type WriteReceiptCoreSuccess = {
  ok: true;
  duplicate: false;
  trackingId: string;
  orderKey: string;
  idempotencyKey: string;
  decisionJobWarning: string | null;
};

export type WriteReceiptCoreDuplicate = {
  ok: true;
  duplicate: true;
  idempotencyKey: string;
};

export type WriteReceiptCoreErrorCode =
  | "receipt_core_tracking_not_found"
  | "receipt_core_session_expired"
  | "receipt_core_session_lookup_error"
  | "receipt_core_tracking_event_insert_error"
  | "receipt_core_order_insert_error";

export type WriteReceiptCoreFailure = {
  ok: false;
  code: WriteReceiptCoreErrorCode;
  error: string;
};

export type WriteReceiptCoreResult =
  | WriteReceiptCoreSuccess
  | WriteReceiptCoreDuplicate
  | WriteReceiptCoreFailure;

const SHORT_REF_RE = /^OA-[A-Z2-9]{5}$/;

function normalizeShortRef(value: string): string | null {
  const normalized = value.trim().toUpperCase();
  return SHORT_REF_RE.test(normalized) ? normalized : null;
}

function toTrackingId(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.startsWith("trk:") ? trimmed.slice(4) : trimmed;
}

export async function writeReceiptCore(
  input: WriteReceiptCoreInput
): Promise<WriteReceiptCoreResult> {
  const { supabase, tenantId, trackingRef, revenue, currency, externalOrderId, productName, notes } = input;

  const shortRef = normalizeShortRef(trackingRef);
  const trackingIdInput = shortRef ? null : toTrackingId(trackingRef);

  const baseQuery = supabase
    .from("tracking_sessions")
    .select("tenant_id, ad_id, expires_at, tracking_id, short_ref")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(1);

  const { data: session, error: sessionError } = shortRef
    ? await baseQuery.eq("short_ref", shortRef).maybeSingle()
    : await baseQuery.eq("tracking_id", trackingIdInput as string).maybeSingle();

  if (sessionError) {
    return { ok: false, code: "receipt_core_session_lookup_error", error: sessionError.message };
  }

  const sessionExpired =
    !!session?.expires_at &&
    new Date(session.expires_at).getTime() <= Date.now();

  if (!session || sessionExpired) {
    return {
      ok: false,
      code: sessionExpired ? "receipt_core_session_expired" : "receipt_core_tracking_not_found",
      error: "Referência de venda não encontrada ou expirada.",
    };
  }

  const trackingId = session.tracking_id;

  const uniqueExternalId = externalOrderId ?? `receipt:${trackingId}:${uuidv4()}`;
  const decisionJobSourceEventId = externalOrderId ? uniqueExternalId : null;

  const metadata: Record<string, unknown> = {
    currency,
    external_order_id: externalOrderId ?? uniqueExternalId,
    outcome_source: "manual_receipt",
    input_reference: trackingRef,
    ...(shortRef ? { short_ref: shortRef } : {}),
    ...(productName ? { product_name: productName } : {}),
    ...(notes ? { notes } : {}),
  };

  const rawPayload: Record<string, unknown> = {
    revenue,
    currency,
    ...(externalOrderId ? { external_order_id: externalOrderId } : {}),
    ...(productName ? { product_name: productName } : {}),
    ...(notes ? { notes } : {}),
  };

  const { error: insertError } = await supabase.from("tracking_events").insert({
    tenant_id: tenantId,
    ad_id: session.ad_id,
    tracking_id: trackingId,
    event_type: "sale",
    revenue,
    metadata,
    external_id: externalOrderId ?? uniqueExternalId,
    unique_external_id: uniqueExternalId,
    provider: "receipt",
    raw_payload: rawPayload,
    normalization_status: "pending",
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return { ok: true, duplicate: true, idempotencyKey: uniqueExternalId };
    }
    return { ok: false, code: "receipt_core_tracking_event_insert_error", error: insertError.message };
  }

  const canonicalOrder = await writeCanonicalOrder({
    supabase: supabase as unknown as SupabaseClient,
    tenantId,
    trackingId,
    revenue,
    uniqueExternalId,
  });

  if (canonicalOrder.error) {
    return { ok: false, code: "receipt_core_order_insert_error", error: canonicalOrder.error };
  }

  const { error: enqueueError } = await supabase.rpc("enqueue_decision_job", {
    p_tenant_id: tenantId,
    p_source_event_id: decisionJobSourceEventId,
  });

  let decisionJobWarning: string | null = null;
  if (enqueueError) {
    decisionJobWarning = enqueueError.message;
    console.warn("[receipt] enqueue_decision_job_failed", {
      tenant_id: tenantId,
      tracking_id: trackingId,
      error: enqueueError.message,
    });
  }

  return {
    ok: true,
    duplicate: false,
    trackingId,
    orderKey: canonicalOrder.orderKey,
    idempotencyKey: uniqueExternalId,
    decisionJobWarning,
  };
}
