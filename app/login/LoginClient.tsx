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
    setForm(initialForm);
    setErrorMessage(null);
    setNoticeMessage(null);
    setSuccessMessage(null);
    setLegalAccepted(false);
    setSubmitting(false);
    setOauthSubmitting(false);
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
    setForm(initialForm);
  }

  return (
    <main
      className={`${dmSans.variable} ${syne.variable} relative min-h-screen overflow-hidden bg-[#050b18] px-6 py-8 font-[var(--font-landing-body)] text-slate-100 sm:py-10`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.04),transparent_35%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-0 top-0 z-0 h-[320px] w-[320px] rounded-full bg-white/5 blur-[100px]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[420px] items-center justify-start pb-6">
        <Link href="/" className="inline-flex items-center gap-3 text-white">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sm font-bold text-slate-950">
            OA
          </span>
          <span className="font-[var(--font-landing-display)] text-lg font-bold tracking-tight">
            {sharedCopy.brand.name}
          </span>
        </Link>
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[420px] justify-center">
        <section className="w-full rounded-[28px] border border-white/12 bg-[#0d1528] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:p-7">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
              {mode === "signup" ? "Criar conta" : "Entrar"}
            </span>

            <button
              type="button"
              onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
              className="text-xs text-slate-400 underline underline-offset-2 transition-colors hover:text-white"
            >
              {mode === "signup" ? "Já tem conta?" : "Criar conta"}
            </button>
          </div>

          <h1 className="font-[var(--font-landing-display)] text-3xl font-bold tracking-[-0.02em] text-white">
            {modeCopy.pageHeading}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{modeCopy.pageBody}</p>

          {mode === "signup" && selectedPlan ? (
            <div className="mt-3 inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-200">
              {authCopy.planHint(selectedPlan)}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => {
              void handleGoogleSignIn();
            }}
            disabled={submitting || oauthSubmitting}
            className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {oauthSubmitting
              ? googleButtonCopy.pendingLabel
              : googleButtonCopy.label}
          </button>

          <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-500">
            <span className="h-px flex-1 bg-white/10" />
            {authCopy.common.dividerLabel}
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
            {mode === "signup" ? (
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500">
                  {authCopy.common.nameLabel}
                </label>
                <input
                  type="text"
                  placeholder={authCopy.common.namePlaceholder}
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  autoComplete="name"
                />
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500">
                {authCopy.common.emailLabel}
              </label>
              <input
                type="email"
                placeholder={authCopy.common.emailPlaceholder}
                className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500">
                {authCopy.common.passwordLabel}
              </label>
              <input
                type="password"
                placeholder={authCopy.common.passwordPlaceholder}
                className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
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
              className="w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? authCopy.common.processingLabel
                : modeCopy.submitLabel}
            </button>
          </form>

          <div className="mt-4 text-center text-xs text-slate-500">
            {modeCopy.footerPrompt}{" "}
            <button
              type="button"
              onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
              className="text-slate-300 underline underline-offset-2 transition-colors hover:text-white"
            >
              {modeCopy.footerAction}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}