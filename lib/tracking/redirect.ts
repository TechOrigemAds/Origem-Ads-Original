const TRACKING_BASE_URL_ENV = "NEXT_PUBLIC_TRACKING_BASE_URL";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

function removeTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function normalizeTrackingBaseUrl(raw: string): string {
  return removeTrailingSlash(raw.trim());
}

export function getTrackingBaseUrl(fallbackOrigin: string): string {
  const envBaseUrl = process.env[TRACKING_BASE_URL_ENV]?.trim();

  if (envBaseUrl && envBaseUrl.length > 0) {
    return normalizeTrackingBaseUrl(envBaseUrl);
  }

  return normalizeTrackingBaseUrl(fallbackOrigin);
}

export function buildPublicTrackingUrl(params: {
  tenantSlug: string;
  slug: string;
  fallbackOrigin: string;
}): string {
  const baseUrl = getTrackingBaseUrl(params.fallbackOrigin);
  const tenant = encodeURIComponent(params.tenantSlug);
  const slug = encodeURIComponent(params.slug);

  return `${baseUrl}/r/${tenant}/${slug}`;
}

function normalizeWhatsappNumber(phoneNumber: string): string {
  const normalized = phoneNumber.replace(/[^\d]/g, "");

  if (!normalized) {
    throw new Error("tracking_link phone_number is required for whatsapp destination");
  }

  return normalized;
}

export function buildWhatsAppDestination(params: {
  phoneNumber: string;
  message: string;
}): string {
  const phone = normalizeWhatsappNumber(params.phoneNumber);
  const target = new URL(`https://wa.me/${phone}`);
  target.searchParams.set("text", params.message);
  return target.toString();
}

export function buildUrlDestination(params: {
  destinationUrl: string;
  requestSearchParams: URLSearchParams;
}): string {
  const destination = new URL(params.destinationUrl);

  for (const key of UTM_KEYS) {
    const value = params.requestSearchParams.get(key);

    if (value) {
      destination.searchParams.set(key, value);
    }
  }

  return destination.toString();
}
