import Stripe from "stripe";
import {
  BILLING_BUCKET_CONFIG,
  type CommercialBucket,
  type PaidCommercialPlan,
} from "@/lib/billingConfig";

let cachedStripe: Stripe | null = null;

const STRIPE_PRICE_ENV: Record<CommercialBucket, Record<PaidCommercialPlan, string>> = {
  br: {
    protecao: "STRIPE_PRICE_BR_PROTECAO",
    lucro: "STRIPE_PRICE_BR_LUCRO",
  },
  emerging: {
    protecao: "STRIPE_PRICE_EMERGING_PROTECAO",
    lucro: "STRIPE_PRICE_EMERGING_LUCRO",
  },
  us: {
    protecao: "STRIPE_PRICE_US_PROTECAO",
    lucro: "STRIPE_PRICE_US_LUCRO",
  },
  eu: {
    protecao: "STRIPE_PRICE_EU_PROTECAO",
    lucro: "STRIPE_PRICE_EU_LUCRO",
  },
};

export function getStripeServerClient(): Stripe {
  if (cachedStripe) {
    return cachedStripe;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY.");
  }

  cachedStripe = new Stripe(secretKey);
  return cachedStripe;
}

export function getStripeWebhookSecret(): string {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!webhookSecret) {
    throw new Error("Missing STRIPE_WEBHOOK_SECRET.");
  }

  return webhookSecret;
}

export function resolveStripePriceId(params: {
  bucket: CommercialBucket;
  plan: PaidCommercialPlan;
}): string {
  if (params.plan === "protecao") {
    const unified = process.env.STRIPE_PRICE_PROTECAO?.trim();
    if (unified) {
      return unified;
    }
  }

  if (params.plan === "lucro") {
    const unified = process.env.STRIPE_PRICE_LUCRO?.trim();
    if (unified) {
      return unified;
    }
  }

  const envName = STRIPE_PRICE_ENV[params.bucket][params.plan];
  const envValue = process.env[envName]?.trim();

  if (envValue) {
    return envValue;
  }

  const fallback = BILLING_BUCKET_CONFIG[params.bucket].plans[params.plan].priceId;

  if (fallback) {
    return fallback;
  }

  throw new Error(`Missing Stripe price ID for ${params.bucket}:${params.plan}.`);
}

export function resolvePlanAndBucketFromStripePriceId(priceId: string): {
  bucket: CommercialBucket;
  plan: PaidCommercialPlan;
} | null {
  const unifiedProtecao = process.env.STRIPE_PRICE_PROTECAO?.trim();
  if (unifiedProtecao && priceId === unifiedProtecao) {
    return { bucket: "br", plan: "protecao" };
  }

  const unifiedLucro = process.env.STRIPE_PRICE_LUCRO?.trim();
  if (unifiedLucro && priceId === unifiedLucro) {
    return { bucket: "br", plan: "lucro" };
  }

  for (const [bucket, config] of Object.entries(BILLING_BUCKET_CONFIG) as Array<
    [CommercialBucket, typeof BILLING_BUCKET_CONFIG[CommercialBucket]]
  >) {
    for (const plan of ["protecao", "lucro"] as const) {
      const envName = STRIPE_PRICE_ENV[bucket][plan];
      const envValue = process.env[envName]?.trim();
      const configuredAlias = config.plans[plan].priceId;

      if (priceId === envValue || priceId === configuredAlias) {
        return { bucket, plan };
      }
    }
  }

  return null;
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}
