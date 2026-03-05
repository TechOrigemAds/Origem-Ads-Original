export type TrialPlan = "starter" | "pro";

type FunnelEventName =
  | "landing_cta_clicked"
  | "auth_modal_opened"
  | "auth_signup_success"
  | "auth_login_success"
  | "auth_google_started"
  | "onboarding_started"
  | "first_insight_seen"
  | "upsell_seen";

const TRIAL_STARTED_AT_KEY = "origem.trialStartedAt";
const SELECTED_PLAN_KEY = "origem.selectedPlan";

export function trackFunnelEvent(event: FunnelEventName, payload?: Record<string, unknown>) {
  if (typeof window === "undefined") {
    return;
  }

  const safePayload = payload ?? {};

  const win = window as typeof window & {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  };

  win.dataLayer?.push({
    event,
    ...safePayload,
  });

  if (typeof win.gtag === "function") {
    win.gtag("event", event, safePayload);
  }

  if (process.env.NODE_ENV !== "production") {
    console.debug("[funnel]", event, safePayload);
  }
}

export function persistTrialContext(plan: TrialPlan | null) {
  if (typeof window === "undefined") {
    return;
  }

  const existingStart = window.localStorage.getItem(TRIAL_STARTED_AT_KEY);

  if (!existingStart) {
    window.localStorage.setItem(TRIAL_STARTED_AT_KEY, String(Date.now()));
  }

  if (plan) {
    window.localStorage.setItem(SELECTED_PLAN_KEY, plan);
  }
}

export function readTrialContext(): { daysOnTrial: number; selectedPlan: TrialPlan | null } {
  if (typeof window === "undefined") {
    return { daysOnTrial: 0, selectedPlan: null };
  }

  const rawStart = window.localStorage.getItem(TRIAL_STARTED_AT_KEY);
  const rawPlan = window.localStorage.getItem(SELECTED_PLAN_KEY);

  const timestamp = rawStart ? Number(rawStart) : Number.NaN;
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const daysOnTrial = Number.isFinite(timestamp) ? Math.max(0, Math.floor((now - timestamp) / dayMs)) : 0;
  const selectedPlan = rawPlan === "starter" || rawPlan === "pro" ? rawPlan : null;

  return {
    daysOnTrial,
    selectedPlan,
  };
}
