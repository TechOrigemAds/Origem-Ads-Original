"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthLegalConsent from "@/components/auth/AuthLegalConsent";
import { authTheme } from "@/components/auth/authTheme";
import { authCopy } from "@/lib/copy/authCopy";
import {
  buildLegalAcceptanceMetadata,
  buildOAuthCallbackUrl,
  DEFAULT_POST_AUTH_REDIRECT,
  getSignupRedirect,
  normalizePlan,
  type SurfacePlan,
} from "@/lib/auth-redirect";
import { persistTrialContext, trackFunnelEvent } from "@/lib/funnel";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type AuthMode = "signup" | "login";
type CanonicalPlanType = SurfacePlan;
type PlanType = CanonicalPlanType | "protecao";

type AuthForm = {
  name: string;
  email: string;
  password: string;
};

const initialForm: AuthForm = {
  name: "",
  email: "",
  password: "",
};

function normalizeMode(value: string | null): AuthMode | null {
  return value === "signup" || value === "login" ? value : null;
}

function normalizeRequestedPlan(value: string | null): PlanType | null {
  if (value === "protecao") return "protecao";
  return normalizePlan(value) as CanonicalPlanType | null;
}

function toCanonicalPlan(plan: PlanType | null): SurfacePlan | null {
  return plan as SurfacePlan | null;
}

function getPlanBadge(plan: PlanType | null) {
  switch (plan) {
    case "protecao":
      return "Plano Proteção";
    case "lucro":
      return "Plano Lucro";
    default:
      return null;
  }
}

export default function LandingAuthModal() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signup");
  const [form, setForm] = useState<AuthForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [oauthSubmitting, setOauthSubmitting] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanType | null>(null);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const googleButtonCopy = authCopy.common.googleButtons[mode];
  const canonicalSelectedPlan = toCanonicalPlan(selectedPlan);
  const planBadge = getPlanBadge(selectedPlan);

  const heading = mode === "signup" ? "Crie sua conta" : "Entre";
  const body =
    mode === "signup"
      ? "Continue em poucos segundos."
      : "Volte para sua conta.";

  function syncUrlState(nextMode: AuthMode | null, nextPlan: PlanType | null) {
    const url = new URL(window.location.href);

    if (nextMode) {
      url.searchParams.set("auth", nextMode);
    } else {
      url.searchParams.delete("auth");
    }

    if (nextMode === "signup" && nextPlan) {
      url.searchParams.set("plan", nextPlan);
    } else {
      url.searchParams.delete("plan");
    }

    const query = url.searchParams.toString();
    const nextPath = `${url.pathname}${query ? `?${query}` : ""}${url.hash}`;
    window.history.replaceState(null, "", nextPath);
  }

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const trigger = target?.closest<HTMLElement>("[data-auth-open]");

      if (!trigger) return;

      const requestedMode = normalizeMode(trigger.dataset.authOpen ?? null);
      if (!requestedMode) return;

      const requestedPlan = normalizeRequestedPlan(
        trigger.dataset.authPlan ?? null
      );
      const source = trigger.dataset.authSource ?? "unknown";

      event.preventDefault();
      setMode(requestedMode);
      setSelectedPlan(requestedPlan);
      setLegalAccepted(false);
      setShowPassword(false);
      setErrorMessage(null);
      setSuccessMessage(null);
      setForm(initialForm);
      setIsOpen(true);
      syncUrlState(requestedMode, requestedPlan);

      trackFunnelEvent("landing_cta_clicked", {
        source,
        mode: requestedMode,
        plan: requestedPlan ?? "none",
      });

      trackFunnelEvent("auth_modal_opened", {
        mode: requestedMode,
        plan: requestedPlan ?? "none",
        source,
      });
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, []);

  useEffect(() => {
    function applyFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const urlMode = normalizeMode(params.get("auth"));
      const urlPlan = normalizeRequestedPlan(params.get("plan"));

      if (!urlMode) {
        setIsOpen(false);
        setSelectedPlan(null);
        return;
      }

      setMode(urlMode);
      setSelectedPlan(urlPlan);
      setLegalAccepted(false);
      setShowPassword(false);
      setErrorMessage(null);
      setSuccessMessage(null);
      setForm(initialForm);
      setIsOpen(true);
    }

    applyFromUrl();
    window.addEventListener("popstate", applyFromUrl);

    return () => {
      window.removeEventListener("popstate", applyFromUrl);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setForm(initialForm);
        setSubmitting(false);
        setOauthSubmitting(false);
        setLegalAccepted(false);
        setShowPassword(false);
        setErrorMessage(null);
        setSuccessMessage(null);
        syncUrlState(null, null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password;

    if (mode === "signup" && !name) {
      setErrorMessage(authCopy.common.missingNameError);
      setSuccessMessage(null);
      return;
    }

    if (!email || !password) {
      setErrorMessage(authCopy.common.emptyCredentialsError);
      setSuccessMessage(null);
      return;
    }

    if (mode === "signup" && !legalAccepted) {
      setErrorMessage(authCopy.common.legalRequiredError);
      setSuccessMessage(null);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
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

      setIsOpen(false);
      setSubmitting(false);
      trackFunnelEvent("auth_login_success", { surface: "landing_modal" });
      router.push(DEFAULT_POST_AUTH_REDIRECT);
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
      setIsOpen(false);
      setSubmitting(false);
      persistTrialContext(canonicalSelectedPlan);

      trackFunnelEvent("auth_signup_success", {
        surface: "landing_modal",
        plan: selectedPlan ?? "none",
      });

      router.push(getSignupRedirect(canonicalSelectedPlan));
      router.refresh();
      return;
    }

    setSubmitting(false);

    trackFunnelEvent("auth_signup_success", {
      surface: "landing_modal",
      plan: selectedPlan ?? "none",
      email_confirmation_required: true,
    });

    setSuccessMessage(authCopy.common.confirmationMessage);
    setMode("login");
    setShowPassword(false);
    syncUrlState("login", selectedPlan);
  }

  async function handleGoogleSignIn() {
    if (mode === "signup" && !legalAccepted) {
      setErrorMessage(authCopy.common.legalRequiredError);
      setSuccessMessage(null);
      return;
    }

    setOauthSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (mode === "signup") {
      persistTrialContext(canonicalSelectedPlan);
    }

    const redirectTo = buildOAuthCallbackUrl({
      origin: window.location.origin,
      intent: mode,
      next: DEFAULT_POST_AUTH_REDIRECT,
      plan: canonicalSelectedPlan,
      legalAccepted,
    });

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      setErrorMessage(error.message);
      setOauthSubmitting(false);
      return;
    }

    trackFunnelEvent("auth_google_started", {
      surface: "landing_modal",
      mode,
      plan: selectedPlan ?? "none",
    });
  }

  function updateField(field: keyof AuthForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function toggleMode() {
    const nextMode = mode === "signup" ? "login" : "signup";
    setMode(nextMode);
    setForm(initialForm);
    setLegalAccepted(false);
    setShowPassword(false);
    setErrorMessage(null);
    setSuccessMessage(null);
    setOauthSubmitting(false);
    syncUrlState(nextMode, selectedPlan);
  }

  function closeModal() {
    setIsOpen(false);
    setForm(initialForm);
    setSubmitting(false);
    setOauthSubmitting(false);
    setLegalAccepted(false);
    setShowPassword(false);
    setErrorMessage(null);
    setSuccessMessage(null);
    syncUrlState(null, null);
  }

  return (
    <div
      className={`${authTheme.modalOverlay} transition-all duration-300 ${
        isOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closeModal();
        }
      }}
      aria-hidden={!isOpen}
    >
      <div
        className={`${authTheme.modalCard} transition-all duration-300 ${
          isOpen ? "translate-y-0" : "translate-y-5"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "signup" ? "Criar conta" : "Entrar"}
      >
        <button
          type="button"
          aria-label="Fechar"
          className={authTheme.closeButton}
          onClick={closeModal}
        >
          ×
        </button>

        <div className="pr-8">
          <div className="mb-3 flex items-center justify-between">
            <span className={authTheme.overline}>
              {mode === "signup" ? "Criar conta" : "Entrar"}
            </span>

            <button
              type="button"
              className={authTheme.subtleLink}
              onClick={toggleMode}
            >
              {mode === "signup" ? "Já tem conta?" : "Criar conta"}
            </button>
          </div>

          <h2 className={authTheme.heading}>{heading}</h2>
          <p className={authTheme.body}>{body}</p>
        </div>

        {mode === "signup" && planBadge ? (
          <div className={authTheme.planBadge}>{planBadge}</div>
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
                className={authTheme.fieldCyanFocus}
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
              className={authTheme.fieldCyanFocus}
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
                className={authTheme.fieldWithTrailingCyan}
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
              }}
            />
          ) : null}

          {errorMessage ? <p className={authTheme.errorBox}>{errorMessage}</p> : null}

          {successMessage ? (
            <p className={authTheme.successBox}>{successMessage}</p>
          ) : null}

          <button
            type="submit"
            disabled={submitting || oauthSubmitting}
            className={authTheme.primaryButton}
          >
            {submitting ? authCopy.common.processingLabel : "Continuar"}
          </button>
        </form>

        <div className={authTheme.footerText}>
          {mode === "signup" ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
          <button
            type="button"
            className={authTheme.footerLink}
            onClick={toggleMode}
          >
            {mode === "signup" ? "Entrar" : "Criar conta"}
          </button>
        </div>
      </div>
    </div>
  );
}
