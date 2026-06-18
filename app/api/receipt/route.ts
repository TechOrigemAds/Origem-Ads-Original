import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { writeReceiptCore, type WriteReceiptCoreSupabaseClient } from "@/lib/receipt/writeReceiptCore";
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

  const result = await writeReceiptCore({
    supabase: supabase as unknown as WriteReceiptCoreSupabaseClient,
    tenantId,
    trackingRef: referenceRaw as string,
    revenue,
    currency,
    externalOrderId: externalOrderIdRaw,
    productName,
    notes,
  });

  if (!result.ok) {
    switch (result.code) {
      case "receipt_core_tracking_not_found":
      case "receipt_core_session_expired":
        return NextResponse.json(
          { error: "Referência de venda não encontrada ou expirada." },
          { status: 404 }
        );
      case "receipt_core_session_lookup_error":
        return NextResponse.json({ error: result.error }, { status: 500 });
      case "receipt_core_tracking_event_insert_error":
        return NextResponse.json(
          { error: "Falha ao registrar evento de venda." },
          { status: 500 }
        );
      case "receipt_core_order_insert_error":
        return NextResponse.json(
          { error: "Falha ao registrar order canônica." },
          { status: 500 }
        );
    }
  }

  if (result.ok && result.duplicate) {
    return NextResponse.json({
      ok: true,
      receipt: true,
      duplicate: true,
      idempotency_key: result.idempotencyKey,
    });
  }

  const success = result as Extract<typeof result, { ok: true; duplicate: false }>;
  return NextResponse.json({
    ok: true,
    receipt: true,
    tracking_id: success.trackingId,
    order_key: success.orderKey,
    idempotency_key: success.idempotencyKey,
  });
}
