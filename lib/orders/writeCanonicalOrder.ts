import type { SupabaseClient } from "@supabase/supabase-js";

type WriteCanonicalOrderParams = {
  supabase: SupabaseClient;
  tenantId: string;
  trackingId: string;
  revenue: number;
  uniqueExternalId: string | null;
};

type WriteCanonicalOrderResult = {
  orderKey: string;
  error: string | null;
};

export async function writeCanonicalOrder(
  params: WriteCanonicalOrderParams
): Promise<WriteCanonicalOrderResult> {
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
    if (!error || error.code === "23505") {
      return { orderKey, error: null };
    }

    lastError = error.message;
  }

  return { orderKey, error: lastError };
}
