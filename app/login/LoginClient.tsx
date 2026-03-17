"use client";

import { DM_Sans, Syne } from "next/font/google";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthLegalConsent from "@/components/auth/AuthLegalConsent";
import MarketingHeader from "@/components/shells/MarketingHeader";
import { authCopy, getAuthErrorMessage, getAuthNoticeMessage } from "@/lib/copy/authCopy";
import { persistTrialContext, trackFunnelEvent } from "@/lib/funnel";
import {
  buildCheckoutRedirect,
  buildLegalAcceptanceMetadata,
  buildOAuthCallbackUrl,
  DEFAULT_POST_AUTH_REDIRECT,
  getSignupRedirect,
  isPaidSurfacePlan,
  sanitizeRelativeRedirect,
  type SurfacePlan,
} from "@/lib/auth-redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export type AuthMode = "login" | "signup";
export type PlanType = SurfacePlan;

type AuthForm = {
  name: string;
  email: string;
  password: string;
};

type LoginClientProps = {
  initialMode: AuthMode;
  initialPlan: PlanType | null;
  initialNext?: string | null;
  initialError?: string | null;
  initialNotice?: string | null;
};

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-landing-body",
});

const syne = Syne({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-landing-display",
  weight: ["500", "600", "700", "800"],
});

const initialForm: AuthForm = {
  name: "",
  email: "",
  password: "",
};

export default function LoginClient({
  initialMode,
  initialPlan,
  initialNext,
  initialError,
  initialNotice,
}: LoginClientProps) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [selectedPlan] = useState<PlanType | null>(initialPlan);
  const [submitting, setSubmitting] = useState(false);
  const [oauthSubmitting, setOauthSubmitting] = useState(false);
  const [form, setForm] = useState<AuthForm>(initialForm);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() => getAuthErrorMessage(initialError));
  const [noticeMessage, setNoticeMessage] = useState<string | null>(() => getAuthNoticeMessage(initialNotice));
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const modeCopy = authCopy.modes[mode];
  const googleButtonCopy = authCopy.common.googleButtons[mode];

  const postAuthTarget = useMemo(() => {
    const fromServer = sanitizeRelativeRedirect(initialNext);

    if (fromServer) {
      return fromServer;
    }

    if (typeof window !== "undefined") {
      const queryNext = sanitizeRelativeRedirect(new URLSearchParams(window.location.search).get("next"));

      if (queryNext) {
        return queryNext;
      }
    }

    return DEFAULT_POST_AUTH_REDIRECT;
  }, [initialNext]);

  function updateField(field: keyof AuthForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setNoticeMessage(null);
    setSuccessMessage(null);
    setLegalAccepted(false);
  }

  async function handleGoogleSignIn() {
    if (mode === "signup" && !legalAccepted) {
      setErrorMessage(authCopy.common.legalRequiredError);
      setNoticeMessage(null);
      setSuccessMessage(null);
      return;
    }

    setOauthSubmitting(true);
    setErrorMessage(null);
    setNoticeMessage(null);
    setSuccessMessage(null);

    if (mode === "signup") {
      persistTrialContext(selectedPlan);
    }

    const checkoutNextTarget =
      selectedPlan && isPaidSurfacePlan(selectedPlan)
        ? buildCheckoutRedirect(selectedPlan, "auth-google")
        : postAuthTarget;

    const redirectTo = buildOAuthCallbackUrl({
      origin: window.location.origin,
      intent: mode,
      next: checkoutNextTarget,
      plan: selectedPlan,
      legalAccepted,
    });

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setOauthSubmitting(false);
      return;
    }

    trackFunnelEvent("auth_google_started", {
      surface: "login_page",
      mode,
      plan: selectedPlan ?? "none",
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password;

    if (mode === "signup" && !name) {
      setErrorMessage(authCopy.common.missingNameError);
      setNoticeMessage(null);
      setSuccessMessage(null);
      return;
    }

    if (!email || !password) {
      setErrorMessage(authCopy.common.emptyCredentialsError);
      setNoticeMessage(null);
      setSuccessMessage(null);
      return;
    }

    if (mode === "signup" && !legalAccepted) {
      setErrorMessage(authCopy.common.legalRequiredError);
      setNoticeMessage(null);
      setSuccessMessage(null);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setNoticeMessage(null);
    setSuccessMessage(null);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        setErrorMessage(error.message);
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      trackFunnelEvent("auth_login_success", { surface: "login_page" });
      const checkoutTarget =
        selectedPlan && isPaidSurfacePlan(selectedPlan)
          ? buildCheckoutRedirect(selectedPlan, "auth-login")
          : null;
      const safeNext = sanitizeRelativeRedirect(checkoutTarget ?? postAuthTarget);

      if (safeNext?.startsWith("/")) {
        router.push(safeNext);
      } else {
        router.push(DEFAULT_POST_AUTH_REDIRECT);
      }

      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: buildLegalAcceptanceMetadata("email", name),
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setSubmitting(false);
      return;
    }

    if (data.session) {
      setSubmitting(false);
      persistTrialContext(selectedPlan);
      trackFunnelEvent("auth_signup_success", {
        surface: "login_page",
        plan: selectedPlan ?? "none",
      });
      router.push(getSignupRedirect(selectedPlan));
      router.refresh();
      return;
    }

    setSubmitting(false);
    trackFunnelEvent("auth_signup_success", {
      surface: "login_page",
      plan: selectedPlan ?? "none",
      email_confirmation_required: true,
    });
    setSuccessMessage(authCopy.common.confirmationMessage);
    setMode("login");
  }

  return (
    <main
      className={`${dmSans.variable} ${syne.variable} oa-shell oa-shell-marketing overflow-x-clip font-[var(--font-landing-body)] text-[var(--oa-ink)]`}
    >
      <div aria-hidden="true" className="oa-shell-blur" />
      <div className="relative z-10">
        <MarketingHeader authMode="route" />

        <div className="oa-container-marketing grid gap-10 px-4 py-10 md:grid-cols-[minmax(0,1fr)_minmax(360px,430px)] md:items-center">
          <section className="max-w-2xl">
            <p className="oa-eyebrow">
              {authCopy.page.eyebrow}
            </p>
            <h1 className="mt-5 font-[var(--font-landing-display)] text-[clamp(2.6rem,5.3vw,5rem)] font-extrabold leading-[0.98] tracking-[-0.05em] text-[var(--oa-ink-strong)]">
              {authCopy.page.title}
            </h1>
            <p className="mt-5 max-w-xl text-base text-[var(--oa-muted)] md:text-lg">
              {authCopy.page.subtitle}
            </p>
          </section>

          <section className="oa-panel p-7 md:p-8">
            <div className="mb-6 grid grid-cols-2 gap-2 rounded-full border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-1">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`rounded-full px-3 py-2 text-sm font-semibold transition-all ${
                  mode === "login"
                    ? "bg-[var(--oa-accent)] text-white shadow-[0_10px_24px_rgba(34,91,216,0.18)]"
                    : "text-[var(--oa-muted)] hover:bg-white"
                }`}
              >
                {authCopy.modes.login.tabLabel}
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`rounded-full px-3 py-2 text-sm font-semibold transition-all ${
                  mode === "signup"
                    ? "bg-[var(--oa-accent)] text-white shadow-[0_10px_24px_rgba(34,91,216,0.18)]"
                    : "text-[var(--oa-muted)] hover:bg-white"
                }`}
              >
                {authCopy.modes.signup.tabLabel}
              </button>
            </div>

            <h2 className="font-[var(--font-landing-display)] text-3xl font-bold text-[var(--oa-ink-strong)]">
              {modeCopy.pageHeading}
            </h2>
            <p className="mt-2 text-sm text-[var(--oa-muted)]">{modeCopy.pageBody}</p>

            {modeCopy.helper ? <p className="mt-2 text-xs text-[var(--oa-accent-strong)]">{modeCopy.helper}</p> : null}

            {mode === "signup" && selectedPlan ? (
              <p className="mt-3 rounded-2xl border border-[rgba(34,91,216,0.14)] bg-[rgba(34,91,216,0.08)] px-3 py-2 text-xs text-[var(--oa-accent-strong)]">
                {authCopy.planHint(selectedPlan)}
              </p>
            ) : null}

            {mode === "signup" ? (
              <p className="mt-3 rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-3 py-2 text-xs text-[var(--oa-muted)]">
                {authCopy.common.googleSignupHint}
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => {
                void handleGoogleSignIn();
              }}
              disabled={submitting || oauthSubmitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--oa-border)] bg-white px-4 py-3 text-sm font-semibold text-[var(--oa-ink-strong)] shadow-[0_12px_24px_rgba(15,23,40,0.05)] hover:border-[rgba(34,91,216,0.16)] hover:text-[var(--oa-accent-strong)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {oauthSubmitting ? googleButtonCopy.pendingLabel : googleButtonCopy.label}
            </button>

            <div className="mt-4 flex items-center gap-3 text-xs text-[var(--oa-muted-soft)]">
              <span className="h-px flex-1 bg-[var(--oa-border)]" />
              {authCopy.common.dividerLabel}
              <span className="h-px flex-1 bg-[var(--oa-border)]" />
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              {mode === "signup" ? (
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-[var(--oa-muted-soft)]">
                    {authCopy.common.nameLabel}
                  </label>
                  <input
                    type="text"
                    placeholder={authCopy.common.namePlaceholder}
                    className="w-full rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-3 text-sm text-[var(--oa-ink-strong)] outline-none placeholder:text-[var(--oa-muted-soft)] focus:border-[rgba(34,91,216,0.22)]"
                    value={form.name}
                    onChange={(event) => updateField("name", event.target.value)}
                    autoComplete="name"
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-[var(--oa-muted-soft)]">
                  {authCopy.common.emailLabel}
                </label>
                <input
                  type="email"
                  placeholder={authCopy.common.emailPlaceholder}
                  className="w-full rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-3 text-sm text-[var(--oa-ink-strong)] outline-none placeholder:text-[var(--oa-muted-soft)] focus:border-[rgba(34,91,216,0.22)]"
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  autoComplete="email"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-[var(--oa-muted-soft)]">
                  {authCopy.common.passwordLabel}
                </label>
                <input
                  type="password"
                  placeholder={authCopy.common.passwordPlaceholder}
                  className="w-full rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-3 text-sm text-[var(--oa-ink-strong)] outline-none placeholder:text-[var(--oa-muted-soft)] focus:border-[rgba(34,91,216,0.22)]"
                  value={form.password}
                  onChange={(event) => updateField("password", event.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
              </div>

              {mode === "signup" ? (
                <AuthLegalConsent
                  checked={legalAccepted}
                  onChange={(checked) => {
                    setLegalAccepted(checked);

                    if (checked && errorMessage === authCopy.common.legalRequiredError) {
                      setErrorMessage(null);
                    }

                    if (checked && noticeMessage === authCopy.common.authNotices.legal_acceptance_required) {
                      setNoticeMessage(null);
                    }
                  }}
                />
              ) : null}

              {noticeMessage ? (
                <p className="rounded-2xl border border-[rgba(34,91,216,0.14)] bg-[rgba(34,91,216,0.08)] px-3 py-2 text-xs text-[var(--oa-accent-strong)]">
                  {noticeMessage}
                </p>
              ) : null}

              {errorMessage ? (
                <p className="rounded-2xl border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] px-3 py-2 text-xs text-[#9a3412]">
                  {errorMessage}
                </p>
              ) : null}

              {successMessage ? (
                <p className="rounded-2xl border border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] px-3 py-2 text-xs text-[#166534]">
                  {successMessage}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting || oauthSubmitting}
                className="oa-button-primary mt-1 w-full rounded-2xl px-4 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? authCopy.common.processingLabel : modeCopy.submitLabel}
              </button>
            </form>

            <div className="mt-4 text-center text-xs text-[var(--oa-muted)]">
              {modeCopy.footerPrompt}
              <button
                type="button"
                className="ml-1 text-[var(--oa-accent)] underline-offset-2 hover:text-[var(--oa-accent-strong)] hover:underline"
                onClick={() => switchMode(mode === "login" ? "signup" : "login")}
              >
                {modeCopy.footerAction}
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
