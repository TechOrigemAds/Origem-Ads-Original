"use client";

import { trackFunnelEvent } from "@/lib/funnel";
import { normalizeLocale, type SiteLocale } from "@/lib/locale";

export type PublicTrackingEventName =
  | "page_viewed"
  | "cta_clicked"
  | "plan_clicked"
  | "locale_changed"
  | "guided_diagnosis_started"
  | "guided_flow_step_viewed";

export type PublicTrackingPayload = {
  event_name: PublicTrackingEventName;
  page: string;
  section: string;
  locale: SiteLocale;
  viewport: string;
  device_type: "mobile" | "desktop";
  is_authenticated: boolean;
  source_path: string;
  target_path: string | null;
  cta_name?: string;
  plan_id?: string;
  plan_label?: string;
  previous_locale?: SiteLocale;
  next_locale?: SiteLocale;
  step_name?: string;
  step_order?: number;
  entry_point?: string;
  source_section?: string;
};

export type PublicTrackingBase = {
  page?: string;
  section?: string;
  targetPath?: string | null;
  sourcePath?: string;
  locale?: SiteLocale;
  isAuthenticated?: boolean;
};

function getCurrentPath() {
  if (typeof window === "undefined") {
    return "/";
  }

  return window.location.pathname;
}

function getCurrentLocale() {
  if (typeof document === "undefined") {
    return "pt-BR" as SiteLocale;
  }

  return normalizeLocale(document.documentElement.lang);
}

function getViewportLabel() {
  if (typeof window === "undefined") {
    return "server";
  }

  return `${window.innerWidth}x${window.innerHeight}`;
}

function getDeviceType() {
  if (typeof window === "undefined") {
    return "desktop" as const;
  }

  return window.innerWidth < 1024 ? "mobile" : "desktop";
}

function getClientAuthState() {
  if (typeof document === "undefined") {
    return false;
  }

  return document.cookie.includes("sb-") || document.cookie.includes("supabase-auth-token");
}

function buildBasePayload(base?: PublicTrackingBase) {
  const sourcePath = base?.sourcePath ?? getCurrentPath();

  return {
    page: base?.page ?? sourcePath,
    section: base?.section ?? "page",
    locale: base?.locale ?? getCurrentLocale(),
    viewport: getViewportLabel(),
    device_type: getDeviceType(),
    is_authenticated: base?.isAuthenticated ?? getClientAuthState(),
    source_path: sourcePath,
    target_path: base?.targetPath ?? null,
  };
}

export function trackPublicSiteEvent(
  eventName: PublicTrackingEventName,
  payload: Omit<Partial<PublicTrackingPayload>, "event_name" | "viewport" | "device_type"> &
    PublicTrackingBase = {}
) {
  const enrichedPayload: PublicTrackingPayload = {
    event_name: eventName,
    ...buildBasePayload(payload),
    cta_name: payload.cta_name,
    plan_id: payload.plan_id,
    plan_label: payload.plan_label,
    previous_locale: payload.previous_locale,
    next_locale: payload.next_locale,
    step_name: payload.step_name,
    step_order: payload.step_order,
    entry_point: payload.entry_point,
    source_section: payload.source_section,
  };

  trackFunnelEvent(eventName, enrichedPayload);
}
