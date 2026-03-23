import crypto from "crypto";
import { asObject, toExternalId, toNumber, toTrackingId } from "@/lib/integrations/core/json";
import type { JsonObject, NormalizedSaleEvent, SaleIntegration } from "@/lib/integrations/core/types";

function extractTrackingId(payload: JsonObject): string | null {
  const directTrackingId = toTrackingId(payload.tracking_id);
  if (directTrackingId) {
    return directTrackingId;
  }

  const noteAttributes = payload.note_attributes;

  if (!Array.isArray(noteAttributes)) {
    return null;
  }

  for (const attribute of noteAttributes) {
    const obj = asObject(attribute);
    const key = String(obj.name ?? obj.key ?? "").toLowerCase();

    if (key === "tracking_id") {
      return toTrackingId(obj.value ?? obj.val);
    }
  }

  return null;
}

export function verifyShopifyHmac(rawBody: string, hmac: string, secret: string): boolean {
  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
  } catch {
    return false;
  }
}

export function getShopifyShopDomain(headers: Headers): string | null {
  const value = headers.get("x-shopify-shop-domain");
  return value?.trim() || null;
}

export const shopifyIntegration: SaleIntegration = {
  provider: "shopify",
  parse(payload: JsonObject): NormalizedSaleEvent {
    const externalId = toExternalId(payload.id);
    const trackingId = extractTrackingId(payload);

    return {
      provider: "shopify",
      externalId,
      uniqueExternalId: externalId ? `shopify:${externalId}` : null,
      revenue: toNumber(payload.total_price),
      trackingId,
      metadata: {
        source: "shopify",
        tracking_id: trackingId,
      },
    };
  },
};
