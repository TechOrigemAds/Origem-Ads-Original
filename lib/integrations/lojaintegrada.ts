import { toExternalId, toNumber, toTrackingId } from "@/lib/integrations/core/json";
import type { JsonObject, NormalizedSaleEvent, SaleIntegration } from "@/lib/integrations/core/types";

export const lojaIntegradaIntegration: SaleIntegration = {
  provider: "lojaintegrada",
  parse(payload: JsonObject): NormalizedSaleEvent {
    const externalId = toExternalId(payload.id);
    const trackingId = toTrackingId(payload.tracking_id);

    return {
      provider: "lojaintegrada",
      externalId,
      uniqueExternalId: externalId ? `lojaintegrada:${externalId}` : null,
      revenue: toNumber(payload.total ?? payload.valor_total),
      trackingId,
      metadata: {
        source: "lojaintegrada",
        tracking_id: trackingId,
      },
    };
  },
};
