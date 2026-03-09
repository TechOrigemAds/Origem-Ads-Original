import Stripe from "stripe";

type CountrySource = {
  headers: Headers;
  geo?: {
    country?: string | null;
  } | null;
};

const DEFAULT_COUNTRY = "BR";

let cachedStripeClient: Stripe | null = null;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }

  return value;
}

export function getStripeClient(): Stripe {
  if (cachedStripeClient) {
    return cachedStripeClient;
  }

  cachedStripeClient = new Stripe(requireEnv("STRIPE_SECRET_KEY"));
  return cachedStripeClient;
}

export function resolveRequestCountry(source: CountrySource): string {
  const geoCountry = source.geo?.country;
  const vercelCountry = source.headers.get("x-vercel-ip-country");
  const cloudflareCountry = source.headers.get("cf-ipcountry");

  const rawCountry = geoCountry ?? vercelCountry ?? cloudflareCountry ?? DEFAULT_COUNTRY;
  const normalized = rawCountry.trim().toUpperCase();

  return normalized.length > 0 ? normalized : DEFAULT_COUNTRY;
}

export function resolveStripeProPriceId(countryCode: string): string {
  const stripeProBr = requireEnv("STRIPE_PRO_BR");
  const stripeProUsd = requireEnv("STRIPE_PRO_USD");

  return countryCode === "BR" ? stripeProBr : stripeProUsd;
}

export function isActiveSubscriptionStatus(status: string): boolean {
  return status === "trialing" || status === "active";
}
