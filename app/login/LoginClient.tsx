"use client";

import Link from "next/link";
import { DM_Sans, Syne } from "next/font/google";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthLegalConsent from "@/components/auth/AuthLegalConsent";
import {
  authCopy,
  getAuthErrorMessage,
  getAuthNoticeMessage,
} from "@/lib/copy/authCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";
import { persistTrialContext, trackFunnelEvent } from "@/lib/funnel";
import {
  buildLegalAcceptanceMetadata,
  buildOAuthCallbackUrl,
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

const DEFAULT_LOGIN_REDIRECT = "/dashboard";
const DEFAULT_SIGNUP_REDIRECT = "/onboarding";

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
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    getAuthErrorMessage(initialError)
  );
  const [noticeMessage, setNoticeMessage] = useState<string | null>(() =>
    getAuthNoticeMessage(initialNotice)
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const modeCopy = authCopy.modes[mode];
  const googleButtonCopy = authCopy.common.googleButtons[mode];

  const postAuthTarget = useMemo(() => {
    const fromServer = sanitizeRelativeRedirect(initialNext);

    if (fromServer) {
      return fromServer;
    }

    if (typeof window !== "undefined") {
      const queryNext = sanitizeRelativeRedirect(
        new URLSearchParams(window.location.search).get("next")
      );

      if (queryNext) {
        return queryNext;
      }
    }

    return mode === "signup"
      ? DEFAULT_SIGNUP_REDIRECT
      : DEFAULT_LOGIN_REDIRECT;
  }, [initialNext, mode]);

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

    const redirectTo = buildOAuthCallbackUrl({
      origin: window.location.origin,
      intent: mode,
      next: postAuthTarget,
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
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      trackFunnelEvent("auth_login_success", { surface: "login_page" });

      const safeNext = sanitizeRelativeRedirect(postAuthTarget);

      if (safeNext?.startsWith("/")) {
        router.push(safeNext);
      } else {
        router.push(DEFAULT_LOGIN_REDIRECT);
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
      router.push(DEFAULT_SIGNUP_REDIRECT);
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
      className={`${dmSans.variable} ${syne.variable} relative min-h-screen overflow-hidden bg-[#050b18] px-6 py-10 font-[var(--font-landing-body)] text-slate-100`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 [background-image:linear-gradient(rgba(59,130,246,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.05)_1px,transparent_1px)] [background-size:60px_60px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-16 -top-40 z-0 h-[520px] w-[520px] rounded-full bg-blue-500/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-24 bottom-[16%] z-0 h-[460px] w-[460px] rounded-full bg-emerald-400/10 blur-[120px]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1100px] items-start justify-between gap-6 pb-8">
        <Link href="/" className="inline-flex items-center gap-3 text-white">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-emerald-400 text-sm font-bold text-slate-950">
            OA
          </span>
          <span className="font-[var(--font-landing-display)] text-lg font-bold tracking-tight">
            {sharedCopy.brand.name}
          </span>
        </Link>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[1100px] gap-10 md:grid-cols-[1fr_460px] md:items-center">
        <section>
          <p className="inline-block rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-blue-200">
            {authCopy.page.eyebrow}
          </p>
          <h1 className="mt-4 font-[var(--font-landing-display)] text-5xl font-extrabold leading-[1.06] tracking-[-0.03em] text-slate-100 md:text-6xl">
            {authCopy.page.title}
          </h1>
          <p className="mt-5 max-w-xl text-base text-slate-300 md:text-lg">
            {authCopy.page.subtitle}
          </p>
        </section>

        <section className="rounded-3xl border border-white/15 bg-[#0d1528] p-8 shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
                mode === "login"
                  ? "bg-blue-500 text-white"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              {authCopy.modes.login.tabLabel}
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
                mode === "signup"
                  ? "bg-blue-500 text-white"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              {authCopy.modes.signup.tabLabel}
            </button>
          </div>

          <h2 className="font-[var(--font-landing-display)] text-3xl font-bold text-white">
            {modeCopy.pageHeading}
          </h2>
          <p className="mt-2 text-sm text-slate-300">{modeCopy.pageBody}</p>

          {modeCopy.helper ? (
            <p className="mt-2 text-xs text-cyan-200">{modeCopy.helper}</p>
          ) : null}

          {mode === "signup" && selectedPlan ? (
            <p className="mt-3 rounded-xl border border-blue-400/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
              {authCopy.planHint(selectedPlan)}
            </p>
          ) : null}

          {mode === "signup" ? (
            <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
              {authCopy.common.googleSignupHint}
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => {
              void handleGoogleSignIn();
            }}
            disabled={submitting || oauthSubmitting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {oauthSubmitting
              ? googleButtonCopy.pendingLabel
              : googleButtonCopy.label}
          </button>

          <div className="mt-4 flex items-center gap-3 text-xs text-slate-500">
            <span className="h-px flex-1 bg-white/10" />
            {authCopy.common.dividerLabel}
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            {mode === "signup" ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                  {authCopy.common.nameLabel}
                </label>
                <input
                  type="text"
                  placeholder={authCopy.common.namePlaceholder}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  autoComplete="name"
                />
              </div>
            ) : null}

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                {authCopy.common.emailLabel}
              </label>
              <input
                type="email"
                placeholder={authCopy.common.emailPlaceholder}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                {authCopy.common.passwordLabel}
              </label>
              <input
                type="password"
                placeholder={authCopy.common.passwordPlaceholder}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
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

                  if (
                    checked &&
                    noticeMessage ===
                      authCopy.common.authNotices.legal_acceptance_required
                  ) {
                    setNoticeMessage(null);
                  }
                }}
              />
            ) : null}

            {noticeMessage ? (
              <p className="rounded-xl border border-blue-400/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-100">
                {noticeMessage}
              </p>
            ) : null}

            {errorMessage ? (
              <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {errorMessage}
              </p>
            ) : null}

            {successMessage ? (
              <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {successMessage}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting || oauthSubmitting}
              className="w-full rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 px-4 py-3 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_35px_rgba(59,130,246,0.45)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? authCopy.common.processingLabel
                : modeCopy.submitLabel}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}