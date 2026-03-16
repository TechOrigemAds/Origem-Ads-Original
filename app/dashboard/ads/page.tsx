"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardPlanStrip from "@/components/dashboard/DashboardPlanStrip";
import ProductShell from "@/components/shells/ProductShell";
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
      <ProductShell>
        <div className="oa-panel p-6 text-[var(--oa-ink)]">
            {integrationsCopy.ads.loading}
        </div>
      </ProductShell>
    );
  }

  if (!isLoggedIn) {
    return (
      <ProductShell>
        <div className="oa-panel mx-auto max-w-4xl p-6">
            <h1 className="text-2xl font-bold text-[var(--oa-ink-strong)]">{integrationsCopy.ads.unauth.title}</h1>
            <p className="mt-3 text-[var(--oa-muted)]">{integrationsCopy.ads.unauth.subtitle}</p>
            <div className="mt-6 flex gap-3">
              <Link href="/login?next=/dashboard/ads" className="oa-button-primary px-4 py-2 text-sm">
                {integrationsCopy.ads.unauth.loginLabel}
              </Link>
              <Link href="/dashboard" className="oa-button-secondary px-4 py-2 text-sm">
                {integrationsCopy.ads.unauth.backLabel}
              </Link>
            </div>
        </div>
      </ProductShell>
    );
  }

  const hasAccounts = accounts.length > 0;

  return (
    <ProductShell>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="oa-panel p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="oa-eyebrow">{integrationsCopy.ads.header.eyebrow}</p>
              <h1 className="mt-2 text-3xl font-bold text-[var(--oa-ink-strong)]">
                {integrationsCopy.ads.header.title}
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">
                {integrationsCopy.ads.header.subtitle}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href="/dashboard" className="oa-button-secondary px-3 py-2 text-sm">
                {integrationsCopy.ads.header.backLabel}
              </Link>
              <button
                onClick={loadAccounts}
                className="oa-button-secondary px-3 py-2 text-sm"
              >
                {integrationsCopy.ads.header.refreshLabel}
              </button>
            </div>
          </div>

          {oauthErrorText ? (
            <div className="mt-6 rounded-xl border border-[rgba(217,119,6,0.18)] bg-[rgba(245,158,11,0.10)] p-4 text-[#92400e]">
              {oauthErrorText}
            </div>
          ) : null}

          {errorMessage ? (
            <div className="mt-6 rounded-xl border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] p-4 text-[#9a3412]">
              {errorMessage}
            </div>
          ) : null}

          {syncWarning ? (
            <div className="mt-6 rounded-xl border border-[rgba(217,119,6,0.18)] bg-[rgba(245,158,11,0.10)] p-4 text-[#92400e]">
              {syncWarning}
            </div>
          ) : null}

          {!hasAccounts ? (
            <section className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-6">
              <h2 className="text-xl font-semibold text-[var(--oa-ink-strong)]">{integrationsCopy.ads.empty.title}</h2>
              <p className="mt-3 text-[var(--oa-muted)]">{integrationsCopy.ads.empty.subtitle}</p>
              <div className="mt-6 flex gap-3">
                <a
                  href="/api/connect/meta/auth"
                  className="oa-button-primary px-4 py-2 text-sm"
                >
                  {integrationsCopy.ads.empty.primaryCtaLabel}
                </a>
                <Link href="/help" className="oa-button-secondary px-4 py-2 text-sm">
                  {integrationsCopy.ads.empty.secondaryCtaLabel}
                </Link>
              </div>
            </section>
          ) : (
            <section className="mt-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-[var(--oa-ink-strong)]">
                    {integrationsCopy.ads.connected.title}
                  </h2>
                  <p className="mt-2 text-sm text-[var(--oa-muted)]">
                    {integrationsCopy.ads.connected.subtitle}
                  </p>
                </div>
                <button
                  onClick={loadAccounts}
                  className="oa-button-primary px-4 py-2 text-sm"
                >
                  {integrationsCopy.ads.connected.syncLabel}
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)]">
                <table className="w-full text-left text-sm text-[var(--oa-ink)]">
                  <thead className="border-b border-[var(--oa-border)] text-[var(--oa-muted)]">
                    <tr>
                      <th className="py-3">{integrationsCopy.ads.tableHeaders.name}</th>
                      <th className="py-3">{integrationsCopy.ads.tableHeaders.id}</th>
                      <th className="py-3">{integrationsCopy.ads.tableHeaders.currency}</th>
                      <th className="py-3">{integrationsCopy.ads.tableHeaders.status}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((account) => (
                      <tr key={account.id} className="border-b border-[var(--oa-border)]">
                        <td className="py-3">{account.name}</td>
                        <td className="py-3 font-mono text-xs text-[var(--oa-muted)]">{account.id}</td>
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
                  className="oa-button-secondary px-4 py-2 text-sm"
                >
                  {integrationsCopy.ads.connected.reconnectLabel}
                </a>
              </div>
            </section>
          )}
        </section>

        <div className="space-y-4">
          <DashboardPlanStrip compact />

          <section className="oa-panel-soft p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
              {integrationsCopy.ads.supportCard.eyebrow}
            </p>
            <h2 className="mt-2 text-lg font-semibold text-[var(--oa-ink-strong)]">
              {integrationsCopy.ads.supportCard.title}
            </h2>
            <p className="mt-2 text-sm text-[var(--oa-muted)]">
              {integrationsCopy.ads.supportCard.body}
            </p>
            <div className="mt-4">
              <Link href="/help" className="oa-button-secondary px-4 py-2 text-sm">
                {integrationsCopy.ads.supportCard.ctaLabel}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </ProductShell>
  );
}
