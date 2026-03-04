import { toExternalId, toNumber, toTrackingId } from "@/lib/integrations/core/json";
import type { JsonObject, NormalizedSaleEvent, SaleIntegration } from "@/lib/integrations/core/types";

export const nuvemshopIntegration: SaleIntegration = {
  provider: "nuvemshop",
  parse(payload: JsonObject): NormalizedSaleEvent {
    const externalId = toExternalId(payload.id);
    const trackingId = toTrackingId(payload.tracking_id);

    return {
      provider: "nuvemshop",
      externalId,
      uniqueExternalId: externalId ? `nuvemshop:${externalId}` : null,
      revenue: toNumber(payload.total ?? payload.total_price),
      trackingId,
      metadata: {
        source: "nuvemshop",
        tracking_id: trackingId,
      },
    };
  },
};
