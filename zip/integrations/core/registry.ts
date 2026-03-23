import { hotmartIntegration } from "@/lib/integrations/hotmart";
import { lojaIntegradaIntegration } from "@/lib/integrations/lojaintegrada";
import { nuvemshopIntegration } from "@/lib/integrations/nuvemshop";
import { shopifyIntegration } from "@/lib/integrations/shopify";
import type { IntegrationProvider, SaleIntegration } from "@/lib/integrations/core/types";

const INTEGRATIONS: Record<IntegrationProvider, SaleIntegration> = {
  shopify: shopifyIntegration,
  nuvemshop: nuvemshopIntegration,
  lojaintegrada: lojaIntegradaIntegration,
  hotmart: hotmartIntegration,
};

export function isSupportedProvider(provider: string): provider is IntegrationProvider {
  return provider in INTEGRATIONS;
}

export function getIntegration(provider: IntegrationProvider): SaleIntegration {
  return INTEGRATIONS[provider];
}
