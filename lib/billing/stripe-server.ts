import Stripe from "stripe";
import {
  resolveBillingSelection,
  type CommercialPlan,
} from "@/lib/billingConfig";

type StripeEnv = {
  stripeSecretKey: string;
  stripePriceProtecao: string;
  stripePriceLucro: string;
  stripeCheckoutSuccessUrl: string | null;
  stripeCheckoutCancelUrl: string | null;
};

let cachedStripeClient: Stripe | null = null;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required Stripe env: ${name}`);
  }
  return value;
}

function optionalEnv(name: string): string | null {
  const value = process.env[name]?.trim() ?? "";
  return value.length > 0 ? value : null;
}

export function getStripeServerEnv(): StripeEnv {
  return {
    stripeSecretKey: requireEnv("STRIPE_SECRET_KEY"),
    stripePriceProtecao: requireEnv("STRIPE_PRICE_PROTECAO"),
    stripePriceLucro: requireEnv("STRIPE_PRICE_LUCRO"),
    stripeCheckoutSuccessUrl: optionalEnv("STRIPE_CHECKOUT_SUCCESS_URL"),
    stripeCheckoutCancelUrl: optionalEnv("STRIPE_CHECKOUT_CANCEL_URL"),
  };
}

export function getStripeServerClient(): Stripe {
  if (cachedStripeClient) {
    return cachedStripeClient;
  }

  const env = getStripeServerEnv();
  cachedStripeClient = new Stripe(env.stripeSecretKey);
  return cachedStripeClient;
}

export function resolveStripePriceIdForSelection(params: {
  plan: CommercialPlan;
  countryCode?: string | null;
  acceptLanguage?: string | null;
  expectedBucket?: string | null;
}) {
  const selection = resolveBillingSelection({
    plan: params.plan,
    countryCode: params.countryCode,
    acceptLanguage: params.acceptLanguage,
  });

  if (!selection) {
    throw new Error("invalid_plan");
  }

  if (params.expectedBucket && params.expectedBucket !== selection.bucket) {
    throw new Error("bucket_mismatch");
  }

  const env = getStripeServerEnv();

  const realPriceId =
    params.plan === "protecao" ? env.stripePriceProtecao : env.stripePriceLucro;

  return {
    plan: selection.plan,
    bucket: selection.bucket,
    logicalPriceId: selection.priceId,
    displayPrice: selection.displayPrice,
    realPriceId,
  };
}

export function resolveStripeCheckoutReturnUrls(origin: string) {
  const env = getStripeServerEnv();
  return {
    successUrl:
      env.stripeCheckoutSuccessUrl ??
      `${origin}/paywall?entry=checkout_success&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: env.stripeCheckoutCancelUrl ?? `${origin}/paywall?entry=checkout_cancelled`,
  };
}
