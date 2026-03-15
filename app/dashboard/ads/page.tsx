"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";
import { integrationsCopy } from "@/lib/copy/integrationsCopy";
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
  const labels = integrationsCopy.ads.statusLabels;

  if (normalized === "active") {
    return labels.active;
  }

  if (normalized === "disabled") {
    return labels.disabled;
  }

  if (normalized === "pending_risk_review") {
    return labels.pendingRiskReview;
  }

  if (normalized === "closed") {
    return labels.closed;
  }

  if (normalized === "unknown") {
    return labels.unknown;
  }

  return status;
}

function oauthErrorMessage(code: string | null, details: string | null): string | null {
  if (!code) {
    return null;
  }

  const base =
    integrationsCopy.ads.oauthErrors[
      code as keyof typeof integrationsCopy.ads.oauthErrors
    ] || `Erro de conexão: ${code}`;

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
        setErrorMessage(payload?.error || integrationsCopy.ads.messages.loadFailed);
        return;
      }

      const nextAccounts = Array.isArray(payload?.accounts) ? payload.accounts : [];
      setAccounts(nextAccounts);

      if (payload?.error && nextAccounts.length > 0 && payload.connected) {
        setSyncWarning(integrationsCopy.ads.messages.syncWarning);
      }
    } catch {
      setAccounts([]);
      setErrorMessage(integrationsCopy.ads.messages.connectionError);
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
    setOauthErrorText(oauthErrorMessage(code, details));
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-6xl">
          <ProductNav />
          <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            {integrationsCopy.ads.loading}
          </div>
        </div>
      </main>
    );
  }

  if (!isLoggedIn) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-6xl">
          <ProductNav />
          <div className="mx-auto max-w-4xl rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <h1 className="text-2xl font-bold">{integrationsCopy.ads.unauth.title}</h1>
            <p className="mt-3 text-slate-300">{integrationsCopy.ads.unauth.subtitle}</p>
            <div className="mt-6 flex gap-3">
              <Link href="/login?next=/dashboard/ads" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
                {integrationsCopy.ads.unauth.loginLabel}
              </Link>
              <Link href="/dashboard" className="rounded-lg border border-slate-600 px-4 py-2 text-slate-200">
                {integrationsCopy.ads.unauth.backLabel}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const hasAccounts = accounts.length > 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <div className="mb-8 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-slate-400">{integrationsCopy.ads.header.eyebrow}</p>
            <h1 className="mt-1 text-3xl font-bold">{integrationsCopy.ads.header.title}</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/dashboard" className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200">
              {integrationsCopy.ads.header.backLabel}
            </Link>
            <button
              onClick={loadAccounts}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200"
            >
              {integrationsCopy.ads.header.refreshLabel}
            </button>
          </div>
        </div>

        {oauthErrorText ? (
          <div className="mb-6 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-amber-200">
            {oauthErrorText}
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

        {!hasAccounts ? (
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-xl font-semibold">{integrationsCopy.ads.empty.title}</h2>
            <p className="mt-3 text-slate-300">{integrationsCopy.ads.empty.subtitle}</p>
            <div className="mt-6 flex gap-3">
              <a
                href="/api/connect/meta/auth"
                className="rounded-lg bg-blue-500 px-4 py-2 font-medium text-white hover:bg-blue-400"
              >
                {integrationsCopy.ads.empty.primaryCtaLabel}
              </a>
              <Link href="/help" className="rounded-lg border border-slate-600 px-4 py-2 text-slate-200">
                {integrationsCopy.ads.empty.secondaryCtaLabel}
              </Link>
            </div>
          </section>
        ) : (
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">{integrationsCopy.ads.connected.title}</h2>
              <button
                onClick={loadAccounts}
                className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white hover:bg-emerald-400"
              >
                {integrationsCopy.ads.connected.syncLabel}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400">
                  <tr>
                    <th className="py-3">{integrationsCopy.ads.tableHeaders.name}</th>
                    <th className="py-3">{integrationsCopy.ads.tableHeaders.id}</th>
                    <th className="py-3">{integrationsCopy.ads.tableHeaders.currency}</th>
                    <th className="py-3">{integrationsCopy.ads.tableHeaders.status}</th>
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
                {integrationsCopy.ads.connected.reconnectLabel}
              </a>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
