import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { requireTenantContext } from "@/lib/api-auth";
import { writeCanonicalOrder } from "@/lib/orders/writeCanonicalOrder";
import { toTrackingId, toText } from "@/lib/integrations/core";

export const runtime = "nodejs";

type ReceiptBody = {
  tracking_id?: unknown;
  revenue?: unknown;
  currency?: unknown;
  external_order_id?: unknown;
  product_name?: unknown;
  notes?: unknown;
};

function normalizeShortRef(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return /^OA-[A-Z2-9]{5}$/.test(normalized) ? normalized : null;
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);
  if (!auth.ok) return auth.response;

  const { supabase, tenantId } = auth.context;

  let body: ReceiptBody;
  try {
    body = (await request.json()) as ReceiptBody;
  } catch {
    return NextResponse.json({ error: "Body JSON inválido." }, { status: 400 });
  }

  const referenceRaw = toText(body.tracking_id);
  const shortRef = normalizeShortRef(referenceRaw);
  const trackingIdInput = shortRef ? null : toTrackingId(referenceRaw);
  const revenueRaw =
    typeof body.revenue === "string"
      ? Number(body.revenue)
      : (body.revenue as number | undefined);
  const revenue =
    typeof revenueRaw === "number" && Number.isFinite(revenueRaw)
      ? revenueRaw
      : NaN;
  const currencyRaw = toText(body.currency);
  const currency = currencyRaw ? currencyRaw.toUpperCase() : "BRL";
  const externalOrderIdRaw = toText(body.external_order_id);
  const productName = toText(body.product_name);
  const notes = toText(body.notes);

  if (!referenceRaw || (!shortRef && !trackingIdInput)) {
    return NextResponse.json(
      { error: "tracking_id é obrigatório.", field: "tracking_id" },
      { status: 400 }
    );
  }

  if (!Number.isFinite(revenue) || revenue <= 0) {
    return NextResponse.json(
      {
        error: "revenue é obrigatório e deve ser maior que zero.",
        field: "revenue",
      },
      { status: 400 }
    );
  }

  // Generate unique idempotency key; if external_order_id supplied, caller controls idempotency
  const sessionLookupQuery = supabase
    .from("tracking_sessions")
    .select("tenant_id, ad_id, expires_at, tracking_id, short_ref")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(1);

  const { data: session, error: sessionError } = shortRef
    ? await sessionLookupQuery.eq("short_ref", shortRef).maybeSingle()
    : await sessionLookupQuery
        .eq("tracking_id", trackingIdInput as string)
        .maybeSingle();

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 500 });
  }

  const sessionExpired =
    !!session?.expires_at &&
    new Date(session.expires_at).getTime() <= Date.now();

  if (!session || sessionExpired) {
    return NextResponse.json(
      { error: "Referência de venda não encontrada ou expirada." },
      { status: 404 }
    );
  }

  const trackingId = session.tracking_id;

  const uniqueExternalId =
    externalOrderIdRaw ?? `receipt:${trackingId}:${uuidv4()}`;
  const decisionJobSourceEventId = externalOrderIdRaw ? uniqueExternalId : null;

  const metadata: Record<string, unknown> = {
    currency,
    external_order_id: externalOrderIdRaw ?? uniqueExternalId,
    outcome_source: "manual_receipt",
    input_reference: referenceRaw,
    ...(shortRef ? { short_ref: shortRef } : {}),
    ...(productName ? { product_name: productName } : {}),
    ...(notes ? { notes } : {}),
  };

  const rawPayload: Record<string, unknown> = {
    revenue,
    currency,
    ...(externalOrderIdRaw ? { external_order_id: externalOrderIdRaw } : {}),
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
    external_id: externalOrderIdRaw ?? uniqueExternalId,
    unique_external_id: uniqueExternalId,
    provider: "receipt",
    raw_payload: rawPayload,
    normalization_status: "pending",
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json({
        ok: true,
        receipt: true,
        duplicate: true,
        idempotency_key: uniqueExternalId,
      });
    }
    return NextResponse.json(
      { error: "Falha ao registrar evento de venda." },
      { status: 500 }
    );
  }

  const canonicalOrder = await writeCanonicalOrder({
    supabase,
    tenantId,
    trackingId,
    revenue,
    uniqueExternalId,
  });

  if (canonicalOrder.error) {
    return NextResponse.json(
      { error: "Falha ao registrar order canônica." },
      { status: 500 }
    );
  }

  const { error: enqueueError } = await supabase.rpc("enqueue_decision_job", {
    p_tenant_id: tenantId,
    p_source_event_id: decisionJobSourceEventId,
  });

  if (enqueueError) {
    console.warn("[receipt] enqueue_decision_job_failed", {
      tenant_id: tenantId,
      tracking_id: trackingId,
      error: enqueueError.message,
    });
  }

  return NextResponse.json({
    ok: true,
    receipt: true,
    tracking_id: trackingId,
    order_key: canonicalOrder.orderKey,
    idempotency_key: uniqueExternalId,
  });
}
