export type OaMarketingEventName =
  | "oa_pricing_view"
  | "oa_select_plan"
  | "oa_begin_checkout"
  | "oa_subscribe_trial_started";

export type OaMarketingPayload = {
  event: OaMarketingEventName;
  page_type: string;
  plan_id: string | null;
  plan_name: string | null;
  value: number | null;
  currency: string;
  section_id: string | null;
  event_id: string;
};

export type MetaStandardEventName = "InitiateCheckout" | "Subscribe";
export type MetaPixelMode = "standard" | "custom";

type TrackMarketingInput = Omit<OaMarketingPayload, "event_id"> & {
  interaction_key?: string;
  send_meta_pixel?: boolean;
  meta_event_name?: MetaStandardEventName | string | null;
  meta_pixel_mode?: MetaPixelMode;
};

type DataLayerEvent = OaMarketingPayload & {
  source: "origem_ads_landing";
};

type FbqFn = (
  command: "track" | "trackCustom",
  eventName: string,
  params?: Record<string, unknown>,
  options?: { eventID?: string }
) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: FbqFn;
  }
}

const SESSION_KEY = "oa_marketing_session_id";
const EVENT_KEY_PREFIX = "oa_marketing_event_id:";

const META_STANDARD_EVENT_MAP: Partial<
  Record<OaMarketingEventName, MetaStandardEventName>
> = {
  oa_begin_checkout: "InitiateCheckout",
  oa_subscribe_trial_started: "Subscribe",
};

function toSafeString(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toSafeCurrency(currency: string | null | undefined): string {
  const normalized =
    typeof currency === "string" ? currency.trim().toUpperCase() : "BRL";
  return normalized.length > 0 ? normalized : "BRL";
}

function toSafeValue(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function generateRandomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `fallback_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function getSessionId(): string {
  if (typeof window === "undefined") {
    return `srv_${Date.now().toString(36)}`;
  }

  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;

    const created = generateRandomId();
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return generateRandomId();
  }
}

function hashToBase36(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function generateStableEventId(interactionKey?: string): string {
  const safeKey = toSafeString(interactionKey);
  if (!safeKey) return `oa_${generateRandomId()}`;

  const sessionId = getSessionId();
  const storageKey = `${EVENT_KEY_PREFIX}${safeKey}`;

  if (typeof window !== "undefined") {
    try {
      const existing = window.sessionStorage.getItem(storageKey);
      if (existing) return existing;

      const generated = `oa_${hashToBase36(`${sessionId}|${safeKey}`)}`;
      window.sessionStorage.setItem(storageKey, generated);
      return generated;
    } catch {
      return `oa_${hashToBase36(`${sessionId}|${safeKey}`)}`;
    }
  }

  return `oa_${hashToBase36(`${sessionId}|${safeKey}`)}`;
}

export function buildMarketingPayload(
  input: TrackMarketingInput
): OaMarketingPayload {
  return {
    event: input.event,
    page_type: toSafeString(input.page_type) ?? "unknown",
    plan_id: toSafeString(input.plan_id),
    plan_name: toSafeString(input.plan_name),
    value: toSafeValue(input.value),
    currency: toSafeCurrency(input.currency),
    section_id: toSafeString(input.section_id),
    event_id: generateStableEventId(input.interaction_key),
  };
}

export function pushToDataLayer(payload: OaMarketingPayload): boolean {
  if (typeof window === "undefined") return false;

  const eventPayload: DataLayerEvent = {
    ...payload,
    source: "origem_ads_landing",
  };

  try {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push(eventPayload);
    return true;
  } catch {
    return false;
  }
}

function resolveMetaEventConfig(
  input: TrackMarketingInput,
  payload: OaMarketingPayload
):
  | {
      command: "track" | "trackCustom";
      eventName: string;
      params: Record<string, unknown>;
    }
  | null {
  const explicitEventName = toSafeString(input.meta_event_name);
  const mappedStandardEvent = META_STANDARD_EVENT_MAP[payload.event] ?? null;
  const eventName = explicitEventName ?? mappedStandardEvent;

  if (!eventName) return null;

  const mode: MetaPixelMode =
    input.meta_pixel_mode ??
    (mappedStandardEvent && eventName === mappedStandardEvent
      ? "standard"
      : "custom");

  if (mode === "standard") {
    return {
      command: "track",
      eventName,
      params: {
        content_name: payload.plan_name,
        content_ids: payload.plan_id ? [payload.plan_id] : undefined,
        value: payload.value ?? undefined,
        currency: payload.currency,
        page_type: payload.page_type,
        section_id: payload.section_id,
      },
    };
  }

  return {
    command: "trackCustom",
    eventName,
    params: {
      page_type: payload.page_type,
      plan_id: payload.plan_id,
      plan_name: payload.plan_name,
      value: payload.value,
      currency: payload.currency,
      section_id: payload.section_id,
    },
  };
}

export function trackMetaPixel(
  payload: OaMarketingPayload,
  input: TrackMarketingInput
): boolean {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return false;
  }

  const config = resolveMetaEventConfig(input, payload);
  if (!config) return false;

  try {
    window.fbq(config.command, config.eventName, config.params, {
      eventID: payload.event_id,
    });
    return true;
  } catch {
    return false;
  }
}

export function trackMarketingEvent(
  input: TrackMarketingInput
): OaMarketingPayload {
  const payload = buildMarketingPayload(input);

  pushToDataLayer(payload);

  if (input.send_meta_pixel === true) {
    trackMetaPixel(payload, input);
  }

  return payload;
}