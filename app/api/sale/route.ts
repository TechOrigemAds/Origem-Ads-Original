import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { requireTenantContext } from "@/lib/api-auth";
import type { SupabaseClient } from "@supabase/supabase-js";

type SalePayload = {
  tracking_id?: string;
  revenue?: number | string;
  ad_id?: string;
  unique_external_id?: string;
  conversation_id?: string;
  lead_id?: string;
  converted?: boolean;
  sale_value?: number | string;
  currency?: string;
  product_name?: string;
  service_name?: string;
  outcome_source?: string;
  closed_at?: string;
  metadata?: Record<string, unknown> | null;
};

async function insertCanonicalOrder(params: {
  supabase: SupabaseClient;
  tenantId: string;
  trackingId: string;
  revenue: number;
  uniqueExternalId: string | null;
}): Promise<{ orderKey: string; error: string | null }> {
  const { supabase, tenantId, trackingId, revenue, uniqueExternalId } = params;
  const nowIso = new Date().toISOString();
  const trackingOrderKey = `trk:${trackingId}`;
  const orderKey = uniqueExternalId || trackingOrderKey;

  const payloadAttempts: Array<Record<string, unknown>> = [
    {
      tenant_id: tenantId,
      tracking_id: trackingId,
      order_id: orderKey,
      external_order_id: trackingOrderKey,
      revenue,
      order_value: revenue,
      created_at: nowIso,
      timestamp: nowIso,
      updated_at: nowIso,
    },
    {
      tenant_id: tenantId,
      tracking_id: trackingId,
      order_id: orderKey,
      revenue,
      order_value: revenue,
      created_at: nowIso,
      timestamp: nowIso,
      updated_at: nowIso,
    },
    {
      tenant_id: tenantId,
      tracking_id: trackingId,
      order_id: orderKey,
      revenue,
      created_at: nowIso,
      timestamp: nowIso,
      updated_at: nowIso,
    },
  ];

  let lastError = "orders insert failed";

  for (const payload of payloadAttempts) {
    const { error } = await supabase.from("orders").insert(payload);
    if (!error) {
      return { orderKey, error: null };
    }

    if (error.code === "23505") {
      return { orderKey, error: null };
    }

    lastError = error.message;
  }

  return { orderKey, error: lastError };
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  let payload: SalePayload;

  try {
    payload = (await request.json()) as SalePayload;
  } catch {
    return NextResponse.json({ error: "Body JSON invalid." }, { status: 400 });
  }

  const trackingId = payload.tracking_id?.trim();
  const adId = payload.ad_id?.trim();
  const uniqueExternalId = payload.unique_external_id?.trim() || null;
  const conversationId = payload.conversation_id?.trim() || null;
  const leadId = payload.lead_id?.trim() || null;
  const converted =
    typeof payload.converted === "boolean" ? payload.converted : undefined;
  const saleValueRaw = payload.sale_value;
  const saleValue =
    saleValueRaw === undefined || saleValueRaw === null || saleValueRaw === ""
      ? null
      : Number(saleValueRaw);
  const currency = payload.currency?.trim() || null;
  const productName = payload.product_name?.trim() || null;
  const serviceName = payload.service_name?.trim() || null;
  const outcomeSource = payload.outcome_source?.trim() || "api_sale";
  const closedAt = payload.closed_at?.trim() || null;
  const metadata = {
    ...(payload.metadata ?? {}),
    ...(conversationId ? { conversation_id: conversationId } : {}),
    ...(leadId ? { lead_id: leadId } : {}),
    ...(currency ? { currency } : {}),
    ...(productName ? { product_name: productName } : {}),
    ...(serviceName ? { service_name: serviceName } : {}),
    ...(outcomeSource ? { outcome_source: outcomeSource } : {}),
  };
  const revenue = Number(payload.revenue);

  if (!trackingId || !adId || !Number.isFinite(revenue) || revenue < 0) {
    return NextResponse.json(
      {
        error: "Invalid required fields: tracking_id, ad_id and revenue (>= 0).",
      },
      { status: 400 }
    );
  }

  if (saleValue !== null && (!Number.isFinite(saleValue) || saleValue < 0)) {
    return NextResponse.json(
      {
        error: "sale_value must be numeric and >= 0 when provided.",
      },
      { status: 400 }
    );
  }

  const { data: ad, error: adError } = await supabase
    .from("ads")
    .select("id")
    .eq("id", adId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (adError) {
    return NextResponse.json({ error: adError.message }, { status: 500 });
  }

  if (!ad) {
    return NextResponse.json({ error: "Ad not found for tenant." }, { status: 403 });
  }

  const { data: session, error: sessionError } = await supabase
    .from("tracking_sessions")
    .select("ad_id, expires_at")
    .eq("tracking_id", trackingId)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 500 });
  }

  const sessionExpired =
    !!session?.expires_at && new Date(session.expires_at).getTime() <= Date.now();

  if (!session || sessionExpired || session.ad_id !== adId) {
    return NextResponse.json(
      { error: "Invalid tracking_id for this ad." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const effectiveConverted = converted ?? true;
  const effectiveSaleValue = saleValue ?? revenue;
  const effectiveClosedAt = closedAt || nowIso;
  const trackingOrderKey = `trk:${trackingId}`;

  const canonicalOrder = await insertCanonicalOrder({
    supabase,
    tenantId,
    trackingId,
    revenue,
    uniqueExternalId,
  });

  if (canonicalOrder.error) {
    console.error("[sale] canonical_order_insert_failed", {
      tenant_id: tenantId,
      tracking_id: trackingId,
      order_key: canonicalOrder.orderKey,
      error: canonicalOrder.error,
    });

    return NextResponse.json(
      { error: "Failed to persist canonical order.", details: canonicalOrder.error },
      { status: 500 }
    );
  }

  console.info("[sale] canonical_order_persisted", {
    tenant_id: tenantId,
    tracking_id: trackingId,
    order_key: canonicalOrder.orderKey,
    revenue,
  });

  const { error } = await supabase.from("sales").insert({
    id: uuidv4(),
    tracking_id: trackingId,
    tenant_id: tenantId,
    ad_id: adId,
    value: revenue,
    refund_amount: 0,
    status: "confirmed",
    confirmed_at: nowIso,
    revenue,
    external_id: trackingOrderKey,
    unique_external_id: uniqueExternalId,
    conversation_id: conversationId,
    lead_id: leadId,
    converted: effectiveConverted,
    sale_value: effectiveSaleValue,
    currency,
    product_name: productName,
    service_name: serviceName,
    outcome_source: outcomeSource,
    closed_at: effectiveClosedAt,
    metadata,
    created_at: nowIso,
  });

  if (error) {
    if (error.code === "23505" && uniqueExternalId) {
      return NextResponse.json({ success: true, duplicate: true }, { status: 200 });
    }

    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
