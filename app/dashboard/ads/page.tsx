"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type MetaAccount = {
  id: string;
  name: string;
  currency: string | null;
  status: string;
};

type MetaAccountsResponse = {
  accounts?: MetaAccount[];
  connected?: boolean;
  token_expires_at?: string | null;
  connection_status?: string | null;
  error?: string;
};

function statusLabel(status: string): string {
  const normalized = status.toLowerCase();

  if (normalized === "active") {
    return "Ativa";
  }

  if (normalized === "disabled") {
    return "Desativada";
  }

  if (normalized === "pending_risk_review") {
    return "Em revisao";
  }

  if (normalized === "closed") {
    return "Fechada";
  }

  if (normalized === "unknown") {
    return "Indefinida";
  }

  return status;
}

function oauthErrorMessage(code: string | null, details: string | null): string | null {
  if (!code) {
    return null;
  }

  const knownMessages: Record<string, string> = {
    meta_env_missing: "Variaveis de ambiente Meta OAuth ausentes no servidor.",
    google_env_missing: "Variaveis de ambiente Google OAuth ausentes no servidor.",
    unauthorized: "Sessao expirada. Faca login novamente.",
    tenant_not_found: "Tenant nao encontrado para este usuario.",
    invalid_state: "Falha de seguranca no retorno OAuth (state invalido).",
    token_exchange_failed: "Nao foi possivel trocar o code pelo token OAuth.",
    save_failed: "Nao foi possivel salvar a conexao da plataforma no banco.",
    oauth_denied: "Conexao cancelada no provedor OAuth.",
    access_denied: "Conexao cancelada no provedor OAuth.",
  };

  const base = knownMessages[code] || `Erro OAuth: ${code}`;

  if (details) {
    return `${base} (${details})`;
  }

  return base;
}

export default function DashboardAdsPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [accounts, setAccounts] = useState<MetaAccount[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [oauthErrorText, setOauthErrorText] = useState<string | null>(null);
  const [oauthSuccessText, setOauthSuccessText] = useState<string | null>(null);
  const [googleConnectedByOAuth, setGoogleConnectedByOAuth] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    setSyncWarning(null);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      setIsLoggedIn(false);
      setAccounts([]);
      setLoading(false);
      return;
    }

    setIsLoggedIn(true);

    try {
      const response = await fetch("/api/connect/meta/accounts", {
        method: "GET",
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => null)) as MetaAccountsResponse | null;

      if (!response.ok) {
        setAccounts([]);
        setErrorMessage(payload?.error || "Falha ao consultar contas Meta conectadas.");
        return;
      }

      const nextAccounts = Array.isArray(payload?.accounts) ? payload.accounts : [];
      setAccounts(nextAccounts);

      if (payload?.error && nextAccounts.length > 0 && payload.connected) {
        setSyncWarning(
          "Conta conectada localmente. Reconexao necessaria para atualizar dados no Meta."
        );
      }
    } catch {
      setAccounts([]);
      setErrorMessage("Erro de conexao ao consultar contas Meta.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    const details = params.get("details");
    const connected = params.get("connected");
    const status = params.get("status");

    setOauthErrorText(oauthErrorMessage(code, details));

    const oauthSuccess = status === "success";

    if (oauthSuccess && connected === "google") {
      setGoogleConnectedByOAuth(true);
      setOauthSuccessText("Google Ads conectado com sucesso.");
      return;
    }

    if (oauthSuccess && connected === "meta") {
      setOauthSuccessText("Meta Ads conectado com sucesso.");
      return;
    }

    setOauthSuccessText(null);
  }, []);

  const hasAccounts = accounts.length > 0;

  if (loading) {
    return <div className="p-10 text-white">Carregando status das plataformas de midia...</div>;
  }

  if (!isLoggedIn) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-4xl rounded-xl border border-slate-700 bg-slate-900/70 p-6">
          <h1 className="text-2xl font-bold">Conexoes de midia no Dashboard</h1>
          <p className="mt-3 text-slate-300">
            Faca login para conectar suas plataformas de anuncios via OAuth.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/login?next=/dashboard/ads" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
              Ir para login
            </Link>
            <Link href="/dashboard" className="rounded-lg border border-slate-600 px-4 py-2 text-slate-200">
              Voltar ao dashboard
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-slate-400">Integracoes</p>
            <h1 className="mt-1 text-3xl font-bold">Conexoes de Midia</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/dashboard" className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200">
              Voltar
            </Link>
            <button
              onClick={loadAccounts}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200"
            >
              Atualizar
            </button>
          </div>
        </div>

        {oauthErrorText ? (
          <div className="mb-6 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-amber-200">
            {oauthErrorText}
          </div>
        ) : null}

        {oauthSuccessText ? (
          <div className="mb-6 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-4 text-emerald-200">
            {oauthSuccessText}
          </div>
        ) : null}

        {errorMessage ? (
          <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-200">
            {errorMessage}
          </div>
        ) : null}

        {syncWarning ? (
          <div className="mb-6 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-amber-200">
            {syncWarning}
          </div>
        ) : null}

        <section className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-blue-200">Plataforma</p>
                <h2 className="mt-1 text-xl font-semibold">Meta Ads</h2>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  hasAccounts
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-amber-400/40 bg-amber-500/10 text-amber-200"
                }`}
              >
                {hasAccounts ? "Conectado" : "Nao conectado"}
              </span>
            </div>

            <p className="mt-4 text-sm text-slate-300">
              Conecte sua conta Meta para listar contas de anuncio e liberar sincronizacao.
            </p>

            <div className="mt-6">
              <a
                href="/api/connect/meta/auth"
                className="inline-flex rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-400"
              >
                {hasAccounts ? "Reconectar Meta Ads" : "Conectar Meta Ads"}
              </a>
            </div>
          </article>

          <article className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.08em] text-emerald-200">Plataforma</p>
                <h2 className="mt-1 text-xl font-semibold">Google Ads</h2>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  googleConnectedByOAuth
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-amber-400/40 bg-amber-500/10 text-amber-200"
                }`}
              >
                {googleConnectedByOAuth ? "Conectado" : "Nao conectado"}
              </span>
            </div>

            <p className="mt-4 text-sm text-slate-300">
              Conecte o Google Ads via OAuth dedicado para autorizar o acesso da plataforma.
            </p>

            <div className="mt-6">
              <a
                href="/api/connect/google/auth"
                className="inline-flex rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-400"
              >
                {googleConnectedByOAuth ? "Reconectar Google Ads" : "Conectar Google Ads"}
              </a>
            </div>
          </article>
        </section>

        {!hasAccounts ? (
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-xl font-semibold">Nenhuma conta Meta conectada</h2>
            <p className="mt-3 text-slate-300">
              Use o card de Meta Ads acima para iniciar a conexao e liberar sincronizacao.
            </p>
          </section>
        ) : (
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Contas conectadas</h2>
              <button
                onClick={loadAccounts}
                className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white hover:bg-emerald-400"
              >
                Sincronizar campanhas
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400">
                  <tr>
                    <th className="py-3">Nome</th>
                    <th className="py-3">ID</th>
                    <th className="py-3">Moeda</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => (
                    <tr key={account.id} className="border-b border-slate-800">
                      <td className="py-3">{account.name}</td>
                      <td className="py-3 font-mono text-xs">{account.id}</td>
                      <td className="py-3">{account.currency || "-"}</td>
                      <td className="py-3">{statusLabel(account.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6">
              <a
                href="/api/connect/meta/auth"
                className="rounded-lg border border-slate-500 px-4 py-2 text-sm text-slate-200"
              >
                Reconectar Meta Ads
              </a>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
