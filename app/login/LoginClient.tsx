"use client";

import Link from "next/link";
import { DM_Sans, Syne } from "next/font/google";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { persistTrialContext, trackFunnelEvent } from "@/lib/funnel";
import {
  DEFAULT_POST_AUTH_REDIRECT,
  sanitizeRelativeRedirect,
} from "@/lib/auth-redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export type AuthMode = "login" | "signup";
export type PlanType = "starter" | "pro";

type AuthForm = {
  email: string;
  password: string;
};

type LoginClientProps = {
  initialMode: AuthMode;
  initialPlan: PlanType | null;
  initialNext?: string | null;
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
  email: "",
  password: "",
};

export default function LoginClient({ initialMode, initialPlan, initialNext }: LoginClientProps) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [selectedPlan] = useState<PlanType | null>(initialPlan);
  const [submitting, setSubmitting] = useState(false);
  const [oauthSubmitting, setOauthSubmitting] = useState(false);
  const [form, setForm] = useState<AuthForm>(initialForm);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
    setSuccessMessage(null);
  }

  async function handleGoogleSignIn() {
    setOauthSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(postAuthTarget)}`;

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
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const email = form.email.trim();
    const password = form.password;

    if (!email || !password) {
      setErrorMessage("Preencha email e senha para continuar.");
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

      setSubmitting(false);
      trackFunnelEvent("auth_login_success", { surface: "login_page" });
      const safeNext = sanitizeRelativeRedirect(postAuthTarget);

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
      const connectAdsTarget = `/connect-ads${selectedPlan ? `?plan=${selectedPlan}` : ""}`;
      router.push(connectAdsTarget);
      router.refresh();
      return;
    }

    setSubmitting(false);
    trackFunnelEvent("auth_signup_success", {
      surface: "login_page",
      plan: selectedPlan ?? "none",
      email_confirmation_required: true,
    });
    setSuccessMessage("Conta criada. Verifique seu email e depois entre para conectar sua conta Ads.");
    setMode("login");
  }

  const selectedPlanLabel =
    selectedPlan === "pro" ? "Pro" : selectedPlan === "starter" ? "Starter" : null;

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
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-emerald-400">
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white" aria-hidden="true">
              <path d="M12 2L2 7l10 5 10-5-10-5zm0 7L2 14l10 5 10-5-10-5z" />
            </svg>
          </span>
          <span className="font-[var(--font-landing-display)] text-lg font-bold tracking-tight">
            <span className="text-blue-400">Origem</span> Ads
          </span>
        </Link>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[1100px] gap-10 md:grid-cols-[1fr_460px] md:items-center">
        <section>
          <p className="inline-block rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-blue-200">
            Area de autenticacao
          </p>
          <h1 className="mt-4 font-[var(--font-landing-display)] text-5xl font-extrabold leading-[1.06] tracking-[-0.03em] text-slate-100 md:text-6xl">
            Entre e veja quais
            <br />
            anuncios merecem
            <span className="text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
              {" "}
              escala.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base text-slate-300 md:text-lg">
            Login e cadastro usando Supabase SSR Auth, com acesso direto ao seu dashboard de decisoes.
          </p>
        </section>

        <section className="rounded-3xl border border-white/15 bg-[#0d1528] p-8 shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
                mode === "login" ? "bg-blue-500 text-white" : "text-slate-300 hover:bg-white/5"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
                mode === "signup" ? "bg-blue-500 text-white" : "text-slate-300 hover:bg-white/5"
              }`}
            >
              Criar conta
            </button>
          </div>

          <h2 className="font-[var(--font-landing-display)] text-3xl font-bold text-white">
            {mode === "login" ? "Bem-vindo de volta" : "Comece gratis"}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {mode === "login"
              ? "Entre para abrir o dashboard e acompanhar o ROI real."
              : "Crie sua conta e veja seus primeiros dados em minutos."}
          </p>

          {mode === "signup" ? (
            <p className="mt-2 text-xs text-cyan-200">Fluxo rapido: email, senha e conexao Ads em menos de 30s.</p>
          ) : null}

          {mode === "signup" && selectedPlanLabel ? (
            <p className="mt-3 rounded-xl border border-blue-400/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
              Plano selecionado: {selectedPlanLabel}. Depois do cadastro, voce pode seguir para o checkout
              Stripe.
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
            {oauthSubmitting ? "Conectando com Google..." : "Continuar com Google"}
          </button>

          <div className="mt-4 flex items-center gap-3 text-xs text-slate-500">
            <span className="h-px flex-1 bg-white/10" />
            ou use email e senha
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                Email
              </label>
              <input
                type="email"
                placeholder="seu@email.com"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                Senha
              </label>
              <input
                type="password"
                placeholder="Minimo 8 caracteres"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-blue-400/50"
                value={form.password}
                onChange={(event) => updateField("password", event.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
            </div>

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
                ? "Processando..."
                : mode === "login"
                  ? "Entrar"
                  : "Criar conta gratis"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
