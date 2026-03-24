"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthLegalConsent from "@/components/auth/AuthLegalConsent";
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
  if (value === "protecao") {
    return "protecao";
  }

  return normalizePlan(value) as CanonicalPlanType | null;
}

function toCanonicalPlan(plan: PlanType | null): SurfacePlan | null {
  return plan as SurfacePlan | null;
}

function getPlanBadge(plan: PlanType | null) {
  switch (plan) {
    case "protecao":
      return {
        label: "Plano Proteção",
        body: "Entre para ver cedo o que pede pausa, ajuste ou atenção no seu tráfego.",
      };
    case "lucro":
      return {
        label: "Plano Lucro",
        body: "Entre para acompanhar com mais sinais, mais contexto e mais segurança de decisão.",
      };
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const modeCopy = authCopy.modes[mode];
  const googleButtonCopy = authCopy.common.googleButtons[mode];
  const planBadge = getPlanBadge(selectedPlan);
  const canonicalSelectedPlan = toCanonicalPlan(selectedPlan);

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

      if (!trigger) {
        return;
      }

      const requestedMode = normalizeMode(trigger.dataset.authOpen ?? null);

      if (!requestedMode) {
        return;
      }

      const requestedPlan = normalizeRequestedPlan(trigger.dataset.authPlan ?? null);
      const source = trigger.dataset.authSource ?? "unknown";

      event.preventDefault();
      setMode(requestedMode);
      setSelectedPlan(requestedPlan);
      setLegalAccepted(false);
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
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setSubmitting(false);
        setOauthSubmitting(false);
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
      const { error } = await supabase.auth.signInWithPassword({ email, password });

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
    setErrorMessage(null);
    setSuccessMessage(null);
    syncUrlState(null, null);
  }

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-center justify-center bg-black/72 px-5 backdrop-blur-sm transition-all duration-300 ${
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
        className={`relative w-full max-w-[500px] rounded-[32px] border border-white/15 bg-[#0d1528] p-8 shadow-[0_30px_80px_rgba(0,0,0,0.45)] transition-all duration-300 ${
          isOpen ? "translate-y-0" : "translate-y-5"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "signup" ? "Criar conta" : "Entrar"}
      >
        <button
          type="button"
          aria-label="Fechar"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-xl text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
          onClick={closeModal}
        >
          ×
        </button>

        <div className="pr-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-200/80">
            {mode === "signup" ? "comece seu primeiro fluxo" : "volte para sua leitura"}
          </p>
          <h2 className="mt-3 font-[var(--font-landing-display)] text-3xl font-bold text-white">
            {modeCopy.modalHeading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{modeCopy.modalBody}</p>
        </div>

        {planBadge ? (
          <div className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.05] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-100">
              {planBadge.label}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-200">{planBadge.body}</p>
          </div>
        ) : null}

        {mode === "signup" ? (
          <div className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300 sm:grid-cols-3">
            <p>Conta criada em poucos passos</p>
            <p>Entrada orientada ao primeiro valor</p>
            <p>Sem leitura técnica pesada</p>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => {
            void handleGoogleSignIn();
          }}
          disabled={submitting || oauthSubmitting}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {oauthSubmitting ? googleButtonCopy.pendingLabel : googleButtonCopy.label}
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
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-cyan-300/50"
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
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-cyan-300/50"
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
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-cyan-300/50"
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
              }}
            />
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
            className="mt-1 w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-semibold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-cyan-200 hover:shadow-[0_14px_35px_rgba(103,232,249,0.26)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? authCopy.common.processingLabel : modeCopy.submitLabel}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-400">
          {modeCopy.footerPrompt}
          <button
            type="button"
            className="ml-1 text-cyan-200 underline-offset-2 transition-colors hover:text-cyan-100 hover:underline"
            onClick={toggleMode}
          >
            {modeCopy.footerAction}
          </button>
        </div>
      </div>
    </div>
  );
}