export type IntegrationProvider = "shopify" | "nuvemshop" | "lojaintegrada" | "hotmart";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | JsonValue[];

export type JsonObject = Record<string, unknown>;

export type NormalizedSaleEvent = {
  provider: IntegrationProvider;
  externalId: string | null;
  uniqueExternalId: string | null;
  revenue: number;
  trackingId: string | null;
  metadata: JsonObject;
};

export interface SaleIntegration {
  provider: IntegrationProvider;
  parse(payload: JsonObject): NormalizedSaleEvent;
}
