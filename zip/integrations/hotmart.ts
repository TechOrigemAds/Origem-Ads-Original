import { asObject, toExternalId, toNumber, toTrackingId } from "@/lib/integrations/core/json";
import type { JsonObject, NormalizedSaleEvent, SaleIntegration } from "@/lib/integrations/core/types";

export const hotmartIntegration: SaleIntegration = {
  provider: "hotmart",
  parse(payload: JsonObject): NormalizedSaleEvent {
    const purchase = asObject(payload.purchase ?? asObject(payload.data).purchase ?? payload);
    const externalId = toExternalId(
      payload.transaction ?? payload.transaction_id ?? purchase.transaction ?? purchase.id
    );
    const trackingId = toTrackingId(payload.tracking_id ?? purchase.tracking_id);

    return {
      provider: "hotmart",
      externalId,
      uniqueExternalId: externalId ? `hotmart:${externalId}` : null,
      revenue: toNumber(purchase.price ?? purchase.full_price ?? purchase.value),
      trackingId,
      metadata: {
        source: "hotmart",
        tracking_id: trackingId,
      },
    };
  },
};
