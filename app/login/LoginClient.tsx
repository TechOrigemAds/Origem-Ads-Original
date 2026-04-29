"use client";

import Link from "next/link";
import { DM_Sans, Syne } from "next/font/google";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthLegalConsent from "@/components/auth/AuthLegalConsent";
import { authTheme } from "@/components/auth/authTheme";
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

const DEFAULT_LOGIN_REDIRECT = "/dashboard/tracking-links/new";
const DEFAULT_SIGNUP_REDIRECT = "/dashboard/tracking-links/new";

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
  const [showPassword, setShowPassword] = useState(false);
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
    setShowPassword(false);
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
    setShowPassword(false);
  }

  return (
    <main
      className={`${dmSans.variable} ${syne.variable} ${authTheme.shell}`}
    >
      <div aria-hidden="true" className={authTheme.shellGlowTop} />
      <div aria-hidden="true" className={authTheme.shellGlowRight} />

      <div className={authTheme.brandWrap}>
        <Link href="/" className={authTheme.brandLink}>
          <span className={authTheme.brandBadge}>OA</span>
          <span className={authTheme.brandText}>{sharedCopy.brand.name}</span>
        </Link>
      </div>

      <div className={authTheme.centerWrap}>
        <section className={authTheme.card}>
          <div className={authTheme.topRow}>
            <span className={authTheme.overline}>
              {mode === "signup" ? "Criar conta" : "Entrar"}
            </span>

            <button
              type="button"
              onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
              className={authTheme.subtleLink}
            >
              {mode === "signup" ? "Já tem conta?" : "Criar conta"}
            </button>
          </div>

          <h1 className={authTheme.heading}>{modeCopy.pageHeading}</h1>
          <p className={authTheme.body}>{modeCopy.pageBody}</p>

          {mode === "signup" && selectedPlan ? (
            <div className={authTheme.planBadge}>
              {authCopy.planHint(selectedPlan)}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => {
              void handleGoogleSignIn();
            }}
            disabled={submitting || oauthSubmitting}
            className={`${authTheme.googleButton} cursor-pointer`}
          >
            <svg viewBox="0 0 18 18" aria-hidden="true" className="h-4 w-4 shrink-0">
              <path
                fill="#EA4335"
                d="M17.64 9.2c0-.64-.06-1.26-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.56 2.68-3.86 2.68-6.62Z"
              />
              <path
                fill="#4285F4"
                d="M9 18c2.43 0 4.46-.8 5.95-2.18l-2.92-2.26c-.8.54-1.83.86-3.03.86-2.33 0-4.3-1.58-5-3.7H1.97v2.33A9 9 0 0 0 9 18Z"
              />
              <path
                fill="#FBBC05"
                d="M4 10.72A5.4 5.4 0 0 1 3.72 9c0-.6.1-1.18.28-1.72V4.95H1.97A9 9 0 0 0 1 9c0 1.45.35 2.82.97 4.05L4 10.72Z"
              />
              <path
                fill="#34A853"
                d="M9 3.58c1.32 0 2.5.46 3.44 1.36l2.58-2.58C13.45.9 11.42 0 9 0a9 9 0 0 0-7.03 4.95L4 7.28c.7-2.12 2.67-3.7 5-3.7Z"
              />
            </svg>
            <span>
              {oauthSubmitting
                ? googleButtonCopy.pendingLabel
                : googleButtonCopy.label}
            </span>
          </button>

          <div className={authTheme.divider}>
            <span className={authTheme.dividerLine} />
            {authCopy.common.dividerLabel}
            <span className={authTheme.dividerLine} />
          </div>

          <form className={authTheme.form} onSubmit={handleSubmit}>
            {mode === "signup" ? (
              <div>
                <label className={authTheme.label}>
                  {authCopy.common.nameLabel}
                </label>
                <input
                  type="text"
                  placeholder={authCopy.common.namePlaceholder}
                  className={authTheme.field}
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  autoComplete="name"
                />
              </div>
            ) : null}

            <div>
              <label className={authTheme.label}>{authCopy.common.emailLabel}</label>
              <input
                type="email"
                placeholder={authCopy.common.emailPlaceholder}
                className={authTheme.field}
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className={authTheme.label}>
                  {authCopy.common.passwordLabel}
                </label>

                {mode === "login" ? (
                  <Link href="/recuperar-senha" className={authTheme.subtleLink}>
                    {authCopy.common.forgotPasswordLabel}
                  </Link>
                ) : null}
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder={authCopy.common.passwordPlaceholder}
                  className={authTheme.fieldWithTrailing}
                  value={form.password}
                  onChange={(event) => updateField("password", event.target.value)}
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${authTheme.inlineAction}`}
                  aria-label={
                    showPassword
                      ? authCopy.common.hidePasswordLabel
                      : authCopy.common.showPasswordLabel
                  }
                >
                  {showPassword
                    ? authCopy.common.hidePasswordLabel
                    : authCopy.common.showPasswordLabel}
                </button>
              </div>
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

            {noticeMessage ? <p className={authTheme.infoBox}>{noticeMessage}</p> : null}

            {errorMessage ? <p className={authTheme.errorBox}>{errorMessage}</p> : null}

            {successMessage ? (
              <p className={authTheme.successBox}>{successMessage}</p>
            ) : null}

            <button
              type="submit"
              disabled={submitting || oauthSubmitting}
              className={authTheme.primaryButton}
            >
              {submitting
                ? authCopy.common.processingLabel
                : modeCopy.submitLabel}
            </button>
          </form>

          <div className={authTheme.footerText}>
            {modeCopy.footerPrompt}{" "}
            <button
              type="button"
              onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
              className={authTheme.footerLink}
            >
              {modeCopy.footerAction}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
