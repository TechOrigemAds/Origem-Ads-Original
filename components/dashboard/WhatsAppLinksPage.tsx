"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import DashboardPlanStrip from "@/components/dashboard/DashboardPlanStrip";
import ProductShell from "@/components/shells/ProductShell";
import { integrationsCopy } from "@/lib/copy/integrationsCopy";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import {
  DEFAULT_WHATSAPP_COUNTRY,
  formatWhatsAppPreview,
  getWhatsAppCountryOptions,
} from "@/lib/whatsapp-links";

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

export default function WhatsAppLinksPage() {
  const copy = integrationsCopy.whatsappLinks;
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const countryOptions = useMemo(() => getWhatsAppCountryOptions("pt-BR"), []);
  const countryPickerRef = useRef<HTMLDetailsElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [trackingLinks, setTrackingLinks] = useState<TrackingLink[]>([]);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackingSuccess, setTrackingSuccess] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [creatingLink, setCreatingLink] = useState(false);
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null);
  const [linkPendingDelete, setLinkPendingDelete] = useState<TrackingLink | null>(null);
  const [countrySearch, setCountrySearch] = useState("");
  const [formState, setFormState] = useState({
    name: "",
    channel: "meta",
    campaign: "",
    countryIso: DEFAULT_WHATSAPP_COUNTRY,
    nationalNumber: "",
    prefillMessage: "Ref: {ref}",
  });

  const selectedCountry = useMemo(
    () =>
      countryOptions.find((country) => country.isoCode === formState.countryIso) ?? countryOptions[0],
    [countryOptions, formState.countryIso]
  );

  const filteredCountries = useMemo(() => {
    const query = countrySearch.trim().toLowerCase();

    if (!query) {
      return countryOptions;
    }

    return countryOptions.filter((country) => country.searchLabel.includes(query));
  }, [countryOptions, countrySearch]);

  const phonePreview = useMemo(
    () =>
      formatWhatsAppPreview({
        countryIso: formState.countryIso,
        nationalNumber: formState.nationalNumber,
      }),
    [formState.countryIso, formState.nationalNumber]
  );

  const buildFinalLink = useCallback((refCode: string) => {
    if (typeof window === "undefined") {
      return `/api/t/${refCode}`;
    }

    return `${window.location.origin}/api/t/${refCode}`;
  }, []);

  const loadTrackingLinks = useCallback(
    async (accessToken: string) => {
      setTrackingError(null);
      setTrackingSuccess(null);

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
          setTrackingError(payload?.error || copy.messages.loadFailed);
          return;
        }

        setTrackingLinks(Array.isArray(payload?.items) ? payload.items : []);
      } catch {
        setTrackingLinks([]);
        setTrackingError(copy.messages.loadFailed);
      }
    },
    [copy.messages.loadFailed]
  );

  const loadPage = useCallback(async () => {
    setLoading(true);
    setTrackingError(null);
    setTrackingSuccess(null);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      setIsLoggedIn(false);
      setTrackingLinks([]);
      setLoading(false);
      return;
    }

    setIsLoggedIn(true);
    await loadTrackingLinks(session.access_token);
    setLoading(false);
  }, [loadTrackingLinks, supabase]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  async function handleCreateTrackingLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingLink(true);
    setTrackingError(null);
    setTrackingSuccess(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setTrackingError(copy.unauth.subtitle);
        return;
      }

      const response = await fetch("/api/tracking-links", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          name: formState.name,
          channel: formState.channel,
          campaign: formState.campaign,
          countryIso: formState.countryIso,
          nationalNumber: formState.nationalNumber,
          prefillMessage: formState.prefillMessage,
        }),
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

      if (!response.ok || !payload?.item) {
        setTrackingError(payload?.error || copy.messages.createFailed);
        return;
      }

      setTrackingLinks((current) => [payload.item as TrackingLink, ...current]);
      setFormState((current) => ({
        ...current,
        name: "",
        campaign: "",
        nationalNumber: "",
      }));
      setTrackingSuccess(null);
    } catch {
      setTrackingError(copy.messages.createFailed);
    } finally {
      setCreatingLink(false);
    }
  }

  async function handleDeleteLink() {
    if (!linkPendingDelete) {
      return;
    }

    setDeletingLinkId(linkPendingDelete.id);
    setTrackingError(null);
    setTrackingSuccess(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setTrackingError(copy.unauth.subtitle);
        return;
      }

      const response = await fetch("/api/tracking-links", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ id: linkPendingDelete.id }),
      });

      const payload = (await response.json().catch(() => null)) as TrackingLinksResponse | null;

      if (!response.ok) {
        setTrackingError(payload?.error || copy.messages.deleteFailed);
        return;
      }

      setTrackingLinks((current) => current.filter((link) => link.id !== linkPendingDelete.id));
      setTrackingSuccess(copy.messages.deleteSuccess);
      setLinkPendingDelete(null);
    } catch {
      setTrackingError(copy.messages.deleteFailed);
    } finally {
      setDeletingLinkId(null);
    }
  }

  async function handleCopyLink(link: TrackingLink) {
    try {
      await navigator.clipboard.writeText(buildFinalLink(link.refCode));
      setCopiedLinkId(link.id);
      window.setTimeout(() => {
        setCopiedLinkId((current) => (current === link.id ? null : current));
      }, 1800);
    } catch {
      setTrackingError(copy.messages.copyFailed);
    }
  }

  function handleCountrySelect(countryIso: string) {
    setFormState((current) => ({ ...current, countryIso }));
    setCountrySearch("");

    if (countryPickerRef.current) {
      countryPickerRef.current.open = false;
    }
  }

  if (loading) {
    return (
      <ProductShell>
        <div className="oa-panel p-6 text-[var(--oa-ink)]">{copy.loading}</div>
      </ProductShell>
    );
  }

  if (!isLoggedIn) {
    return (
      <ProductShell>
        <div className="oa-panel mx-auto max-w-4xl p-6">
          <h1 className="text-2xl font-bold text-[var(--oa-ink-strong)]">{copy.unauth.title}</h1>
          <p className="mt-3 text-[var(--oa-muted)]">{copy.unauth.subtitle}</p>
          <div className="mt-6 flex gap-3">
            <Link
              href="/login?next=/dashboard/whatsapp-links"
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {copy.unauth.loginLabel}
            </Link>
            <Link href="/dashboard" className="oa-button-secondary px-4 py-2 text-sm">
              {copy.unauth.backLabel}
            </Link>
          </div>
        </div>
      </ProductShell>
    );
  }

  return (
    <ProductShell>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="oa-panel p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="oa-eyebrow">{copy.header.eyebrow}</p>
              <h1 className="mt-2 text-3xl font-bold text-[var(--oa-ink-strong)]">
                {copy.header.title}
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">
                {copy.header.subtitle}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href="/dashboard" className="oa-button-secondary px-3 py-2 text-sm">
                {copy.header.backLabel}
              </Link>
              <button onClick={() => void loadPage()} className="oa-button-secondary px-3 py-2 text-sm">
                {copy.header.refreshLabel}
              </button>
            </div>
          </div>

          {trackingError ? (
            <div className="mt-6 rounded-xl border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] p-4 text-[#9a3412]">
              {trackingError}
            </div>
          ) : null}

          {trackingSuccess ? (
            <div className="mt-6 rounded-xl border border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] p-4 text-[#166534]">
              {trackingSuccess}
            </div>
          ) : null}

          <section className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="oa-eyebrow">{copy.eyebrow}</p>
                <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                  {copy.title}
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[var(--oa-muted)]">{copy.subtitle}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)]">
              <form onSubmit={handleCreateTrackingLink} className="oa-panel bg-white p-5">
                <div className="grid gap-4">
                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{copy.form.nameLabel}</span>
                    <input
                      value={formState.name}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, name: event.target.value }))
                      }
                      placeholder={copy.form.namePlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{copy.form.channelLabel}</span>
                    <input
                      value={formState.channel}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, channel: event.target.value }))
                      }
                      placeholder={copy.form.channelPlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{copy.form.campaignLabel}</span>
                    <input
                      value={formState.campaign}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, campaign: event.target.value }))
                      }
                      placeholder={copy.form.campaignPlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                  </label>

                  <div className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{copy.form.countryLabel}</span>
                    <details ref={countryPickerRef} className="group relative">
                      <summary className="list-none rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm text-[var(--oa-ink)] outline-none transition marker:content-none focus:border-[var(--oa-ink)] group-open:border-[var(--oa-ink)]">
                        <div className="flex items-center justify-between gap-3">
                          <span>{selectedCountry?.label ?? copy.form.countryPlaceholder}</span>
                          <span className="text-xs text-[var(--oa-muted)]">Buscar</span>
                        </div>
                      </summary>

                      <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 rounded-2xl border border-[var(--oa-border)] bg-white p-3 shadow-[0_18px_40px_rgba(15,23,40,0.14)]">
                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                            {copy.form.countrySearchLabel}
                          </span>
                          <input
                            value={countrySearch}
                            onChange={(event) => setCountrySearch(event.target.value)}
                            placeholder={copy.form.countrySearchPlaceholder}
                            className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                          />
                        </label>

                        <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-1">
                          {filteredCountries.map((country) => {
                            const isSelected = country.isoCode === formState.countryIso;

                            return (
                              <button
                                key={country.isoCode}
                                type="button"
                                onClick={() => handleCountrySelect(country.isoCode)}
                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                                  isSelected
                                    ? "bg-[rgba(34,91,216,0.08)] text-[var(--oa-accent-strong)]"
                                    : "text-[var(--oa-ink)] hover:bg-white"
                                }`}
                              >
                                <span>{country.countryName}</span>
                                <span className="text-xs text-[var(--oa-muted)]">+{country.callingCode}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </details>
                  </div>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{copy.form.phoneLabel}</span>
                    <input
                      value={formState.nationalNumber}
                      onChange={(event) =>
                        setFormState((current) => ({ ...current, nationalNumber: event.target.value }))
                      }
                      inputMode="tel"
                      placeholder={copy.form.phonePlaceholder}
                      className="rounded-xl border border-[var(--oa-border)] bg-white px-3 py-2 text-sm outline-none transition focus:border-[var(--oa-ink)]"
                    />
                    <span className="text-xs text-[var(--oa-muted)]">{copy.form.phoneHint}</span>
                  </label>

                  <div className="rounded-xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-3 py-3 text-sm text-[var(--oa-muted)]">
                    <p className="text-xs uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                      {copy.form.previewLabel}
                    </p>
                    {phonePreview ? (
                      <div className="mt-2 space-y-1">
                        <p className="font-medium text-[var(--oa-ink-strong)]">{phonePreview.international}</p>
                        <p className="font-mono text-xs text-[var(--oa-ink)]">{phonePreview.waMePath}</p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs">{copy.form.previewEmptyLabel}</p>
                    )}
                  </div>

                  <label className="grid gap-2 text-sm text-[var(--oa-ink)]">
                    <span>{copy.form.messageLabel}</span>
                    <textarea
                      value={formState.prefillMessage}
                      onChange={(event) =>
                        setFormState((current) => ({
                          ...current,
                          prefillMessage: event.target.value,
                        }))
                      }
                      placeholder={copy.form.messagePlaceholder}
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
                    {creatingLink ? copy.form.submittingLabel : copy.form.submitLabel}
                  </button>
                </div>
              </form>

              <section className="oa-panel bg-white p-5">
                <h3 className="text-lg font-semibold text-[var(--oa-ink-strong)]">{copy.list.title}</h3>

                {trackingLinks.length === 0 ? (
                  <div className="mt-5 rounded-2xl border border-dashed border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] p-6 text-center">
                    <p className="text-base font-semibold text-[var(--oa-ink-strong)]">
                      {copy.list.emptyTitle}
                    </p>
                    <p className="mt-2 text-sm text-[var(--oa-muted)]">{copy.list.emptySubtitle}</p>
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
                                {copy.list.refCodeLabel}:{" "}
                                <span className="font-mono text-[var(--oa-ink)]">{link.refCode}</span>
                              </span>
                              <span>
                                {copy.list.channelLabel}: {link.channel}
                              </span>
                              {link.campaign ? (
                                <span>
                                  {copy.list.campaignLabel}: {link.campaign}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyLink(link)}
                            className="oa-button-secondary px-4 py-2 text-sm"
                          >
                            {copiedLinkId === link.id ? copy.list.copiedLabel : copy.list.copyLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => setLinkPendingDelete(link)}
                            className="rounded-full border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] px-4 py-2 text-sm font-medium text-[#9a3412] transition hover:border-[rgba(194,65,12,0.28)]"
                          >
                            {copy.list.deleteLabel}
                          </button>
                        </div>

                        <div className="mt-4 rounded-xl border border-[var(--oa-border)] bg-white px-3 py-3 text-xs text-[var(--oa-muted)]">
                          <p className="mb-1 uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                            {copy.list.finalLinkLabel}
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
              {copy.connectionsCard.eyebrow}
            </p>
            <h2 className="mt-2 text-lg font-semibold text-[var(--oa-ink-strong)]">
              {copy.connectionsCard.title}
            </h2>
            <p className="mt-2 text-sm text-[var(--oa-muted)]">{copy.connectionsCard.body}</p>
            <div className="mt-4">
              <Link href="/connect-ads" className="oa-button-secondary px-4 py-2 text-sm">
                {copy.connectionsCard.ctaLabel}
              </Link>
            </div>
          </section>

          <section className="oa-panel-soft p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
              {copy.supportCard.eyebrow}
            </p>
            <h2 className="mt-2 text-lg font-semibold text-[var(--oa-ink-strong)]">
              {copy.supportCard.title}
            </h2>
            <p className="mt-2 text-sm text-[var(--oa-muted)]">{copy.supportCard.body}</p>
            <div className="mt-4">
              <Link href="/help" className="oa-button-secondary px-4 py-2 text-sm">
                {copy.supportCard.ctaLabel}
              </Link>
            </div>
          </section>
        </div>
      </div>

      {linkPendingDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,40,0.45)] px-4">
          <div className="w-full max-w-md rounded-[28px] border border-[var(--oa-border)] bg-white p-6 shadow-[0_28px_70px_rgba(15,23,40,0.22)]">
            <p className="oa-eyebrow">{copy.header.eyebrow}</p>
            <h2 className="mt-3 text-2xl font-semibold text-[var(--oa-ink-strong)]">
              {copy.deleteModal.title}
            </h2>
            <p className="mt-3 text-sm text-[var(--oa-muted)]">{copy.deleteModal.body}</p>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setLinkPendingDelete(null)}
                className="oa-button-secondary px-4 py-2 text-sm"
                disabled={deletingLinkId === linkPendingDelete.id}
              >
                {copy.deleteModal.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteLink()}
                className="rounded-full border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] px-4 py-2 text-sm font-medium text-[#9a3412] transition hover:border-[rgba(194,65,12,0.28)] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={deletingLinkId === linkPendingDelete.id}
              >
                {copy.deleteModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ProductShell>
  );
}

