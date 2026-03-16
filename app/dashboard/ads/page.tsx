"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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

type TrackingLink = {
  id: string;
  name: string;
  refCode: string;
  channel: string;
  campaign: string | null;
  destinationType: string;
  destinationUrl: string | null;
  phoneNumber: string | null;
  prefillMessage: string | null;
  active: boolean;
  createdAt: string | null;
};

type TrackingLinksResponse = {
  items?: TrackingLink[];
  item?: TrackingLink;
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
  const [trackingLinks, setTrackingLinks] = useState<TrackingLink[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [oauthErrorText, setOauthErrorText] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [creatingLink, setCreatingLink] = useState(false);
  const [formState, setFormState] = useState({
    name: "",
    channel: "meta",
    campaign: "",
    phoneNumber: "",
    prefillMessage: "Ref: {ref}",
  });

  const buildFinalLink = useCallback((refCode: string) => {
    if (typeof window === "undefined") {
      return `/api/t/${refCode}`;
    }

    return `${window.location.origin}/api/t/${refCode}`;
  }, []);

  const loadTrackingLinks = useCallback(
    async (accessToken: string) => {
      setTrackingError(null);

      try {
        const response = await fetch("/api/tracking-links", {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

        if (!response.ok) {
          setTrackingLinks([]);
          setTrackingError(payload?.error || integrationsCopy.ads.trackingLinks.messages.loadFailed);
          return;
        }

        setTrackingLinks(Array.isArray(payload?.items) ? payload.items : []);
      } catch {
        setTrackingLinks([]);
        setTrackingError(integrationsCopy.ads.trackingLinks.messages.loadFailed);
      }
    },
    []
  );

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
      setTrackingLinks([]);
      setLoading(false);
      return;
    }

    setIsLoggedIn(true);

    try {
      const [accountsResponse] = await Promise.all([
        fetch("/api/connect/meta/accounts", {
          method: "GET",
          cache: "no-store",
        }),
        loadTrackingLinks(session.access_token),
      ]);

      const payload = (await accountsResponse.json().catch(() => null)) as MetaAccountsResponse | null;

      if (!accountsResponse.ok) {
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
  }, [loadTrackingLinks, supabase]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    const details = params.get("details");
    setOauthErrorText(oauthErrorMessage(code, details));
  }, []);

  async function handleCreateTrackingLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingLink(true);
    setTrackingError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setTrackingError(integrationsCopy.ads.unauth.subtitle);
        return;
      }

      const response = await fetch("/api/tracking-links", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(formState),
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

      if (!response.ok || !payload?.item) {
        setTrackingError(payload?.error || integrationsCopy.ads.trackingLinks.messages.createFailed);
        return;
      }

      setTrackingLinks((current) => [payload.item as TrackingLink, ...current]);
      setFormState((current) => ({
        ...current,
        name: "",
        campaign: "",
      }));
    } catch {
      setTrackingError(integrationsCopy.ads.trackingLinks.messages.createFailed);
    } finally {
      setCreatingLink(false);
    }
  }

  async function handleCopyLink(link: TrackingLink) {
    try {
      await navigator.clipboard.writeText(buildFinalLink(link.refCode));
      setCopiedLinkId(link.id);
      window.setTimeout(() => setCopiedLinkId((current) => (current === link.id ? null : current)), 1800);
    } catch {
      setTrackingError(integrationsCopy.ads.trackingLinks.messages.copyFailed);
    }
  }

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

          <section className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="oa-eyebrow">{integrationsCopy.ads.trackingLinks.eyebrow}</p>
                <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                  {integrationsCopy.ads.trackingLinks.title}
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[var(--oa-muted)]">
                  {integrationsCopy.ads.trackingLinks.subtitle}
                </p>
              </div>
            </div>

            {trackingError ? (
              <div className="mt-6 rounded-xl border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] p-4 text-[#9a3412]">
                {trackingError}
              </div>
            ) : null}

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)]">
              <form onSubmit={handleCreateTrackingLink} className="oa-panel bg-white p-5">
                <div className="grid gap-4">
                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{integrationsCopy.ads.trackingLinks.form.nameLabel}</span>
                    <input
                      value={formState.name}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, name: event.target.value }))
                      }
                      placeholder={integrationsCopy.ads.trackingLinks.form.namePlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{integrationsCopy.ads.trackingLinks.form.channelLabel}</span>
                    <input
                      value={formState.channel}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, channel: event.target.value }))
                      }
                      placeholder={integrationsCopy.ads.trackingLinks.form.channelPlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{integrationsCopy.ads.trackingLinks.form.campaignLabel}</span>
                    <input
                      value={formState.campaign}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, campaign: event.target.value }))
                      }
                      placeholder={integrationsCopy.ads.trackingLinks.form.campaignPlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{integrationsCopy.ads.trackingLinks.form.phoneLabel}</span>
                    <input
                      value={formState.phoneNumber}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, phoneNumber: event.target.value }))
                      }
                      placeholder={integrationsCopy.ads.trackingLinks.form.phonePlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{integrationsCopy.ads.trackingLinks.form.messageLabel}</span>
                    <textarea
                      value={formState.prefillMessage}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, prefillMessage: event.target.value }))
                      }
                      placeholder={integrationsCopy.ads.trackingLinks.form.messagePlaceholder}
                      rows={3}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>
                </div>

                <div className="mt-5">
                  <button
                    type="submit"
                    disabled={creatingLink}
                    className="oa-button-primary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {creatingLink
                      ? integrationsCopy.ads.trackingLinks.form.submittingLabel
                      : integrationsCopy.ads.trackingLinks.form.submitLabel}
                  </button>
                </div>
              </form>

              <section className="oa-panel bg-white p-5">
                <h3 className="text-lg font-semibold text-[var(--oa-ink-strong)]">
                  {integrationsCopy.ads.trackingLinks.list.title}
                </h3>

                {trackingLinks.length === 0 ? (
                  <div className="mt-5 rounded-2xl border border-dashed border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] p-6 text-center">
                    <p className="text-base font-semibold text-[var(--oa-ink-strong)]">
                      {integrationsCopy.ads.trackingLinks.list.emptyTitle}
                    </p>
                    <p className="mt-2 text-sm text-[var(--oa-muted)]">
                      {integrationsCopy.ads.trackingLinks.list.emptySubtitle}
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    {trackingLinks.map((link) => (
                      <article
                        key={link.id}
                        className="rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-4"
                      >
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div>
                            <h4 className="text-base font-semibold text-[var(--oa-ink-strong)]">
                              {link.name}
                            </h4>
                            <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--oa-muted)]">
                              <span>
                                {integrationsCopy.ads.trackingLinks.list.refCodeLabel}:{" "}
                                <span className="font-mono text-[var(--oa-ink)]">{link.refCode}</span>
                              </span>
                              <span>
                                {integrationsCopy.ads.trackingLinks.list.channelLabel}: {link.channel}
                              </span>
                              {link.campaign ? (
                                <span>
                                  {integrationsCopy.ads.trackingLinks.list.campaignLabel}: {link.campaign}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyLink(link)}
                            className="oa-button-secondary px-4 py-2 text-sm"
                          >
                            {copiedLinkId === link.id
                              ? integrationsCopy.ads.trackingLinks.list.copiedLabel
                              : integrationsCopy.ads.trackingLinks.list.copyLabel}
                          </button>
                        </div>

                        <div className="mt-4 rounded-xl border border-[var(--oa-border)] bg-white px-3 py-3 text-xs text-[var(--oa-muted)]">
                          <p className="mb-1 uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                            {integrationsCopy.ads.trackingLinks.list.finalLinkLabel}
                          </p>
                          <p className="break-all font-mono text-[var(--oa-ink)]">
                            {buildFinalLink(link.refCode)}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </section>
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
