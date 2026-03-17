import Link from "next/link";
import { cookies } from "next/headers";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getJourneyCopy } from "@/lib/copy/journeyCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { createClient } from "@/lib/supabase/server";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type ConnectedProvider = "meta" | "google";
type AdAccountRow = Record<string, unknown>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

function normalizeProvider(value: unknown): ConnectedProvider | null {
  if (value !== "meta" && value !== "google") {
    return null;
  }

  return value;
}

async function getConnectedProviders(): Promise<ConnectedProvider[]> {
  const supabase = await createClient();
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return [];
  }

  const { data: tenantId, error: tenantError } = await supabase.rpc(
    "get_user_tenant"
  );

  if (tenantError || !tenantId) {
    return [];
  }

  const { data, error } = await admin
    .from("ad_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(10);

  if (error) {
    return [];
  }

  const providers = new Set<ConnectedProvider>();

  for (const row of (data ?? []) as AdAccountRow[]) {
    const status = typeof row.status === "string" ? row.status.toLowerCase() : "";
    if (status && status !== "active" && status !== "connected") {
      continue;
    }

    const provider = normalizeProvider(
      typeof row.platform === "string" ? row.platform : row.provider
    );

    if (provider) {
      providers.add(provider);
    }
  }

  return [...providers];
}

export default async function ConnectAdsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const cookieStore = await cookies();
  const locale = resolveLocaleFromCookies(cookieStore);
  const copy = getJourneyCopy(locale).connectAds;
  const sharedCopy = getSharedCopy(locale);
  const params = await searchParams;
  const errorCode = toSingle(params.error);
  const connectedCode = toSingle(params.connected);
  const statusCode = toSingle(params.status);
  const connectedProviders = await getConnectedProviders();
  const hasConnectedProvider = connectedProviders.length > 0;
  const hasGoogleConnected = connectedProviders.includes("google");

  const errorMessage =
    errorCode === "tenant_not_found"
      ? copy.errors.tenant_not_found
      : errorCode === "ad_accounts_missing"
        ? copy.errors.ad_accounts_missing
        : errorCode === "save_failed"
          ? copy.errors.save_failed
          : errorCode === "invalid_state"
            ? copy.errors.invalid_state
            : errorCode === "oauth_denied"
              ? copy.errors.oauth_denied
              : errorCode === "token_exchange_failed"
                ? copy.errors.token_exchange_failed
                : errorCode === "token_validation_failed"
                  ? copy.errors.token_validation_failed
                : errorCode === "meta_env_missing"
                    ? copy.errors.meta_env_missing
                    : errorCode === "google_unavailable"
                      ? copy.errors.google_unavailable
          : errorCode
            ? copy.errors.fallback
            : null;
  const successMessage =
    hasConnectedProvider && connectedCode === "meta" && statusCode === "success"
      ? copy.successMessage
      : null;

  return (
    <GuidedFlowShell
      eyebrow={copy.eyebrow}
      contextLabel={copy.title}
      backHref="/setup"
      backLabel={sharedCopy.actions.back}
      exitLabel={sharedCopy.actions.openDashboard}
      currentLocale={locale}
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <PublicPageInstrumentation
        page="/connect-ads"
        section="guided-flow"
        locale={locale}
        guidedStep={{ name: "connect-ads", order: 2 }}
      />
      <div className="oa-container-guided">
        <section className="oa-panel px-8 py-10">
          <div className="max-w-3xl">
            <p className="oa-eyebrow">{copy.eyebrow}</p>
            <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">{copy.subtitle}</p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <div className="space-y-3">
              <form action="/api/connect/meta/auth" method="get">
                <button
                  type="submit"
                  data-track-events="cta_clicked"
                  data-track-section="connect-ads-provider"
                  data-track-cta-name={copy.providers.meta.title}
                  data-track-target-path="/api/connect/meta/auth"
                  className="block w-full rounded-3xl border border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] px-5 py-5 text-left text-sm font-semibold text-[var(--oa-accent-strong)] transition-colors hover:bg-[rgba(34,91,216,0.12)]"
                >
                  <span className="block text-base text-[var(--oa-ink-strong)]">
                    {copy.providers.meta.title}
                  </span>
                  <span className="mt-1 block text-xs text-[var(--oa-muted)]">
                    {copy.providers.meta.description}
                  </span>
                </button>
              </form>

              {hasGoogleConnected ? (
                <div className="block w-full rounded-3xl border border-[rgba(19,121,91,0.16)] bg-[rgba(19,121,91,0.08)] px-5 py-5 text-left text-sm font-semibold text-[#166534]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="block text-base text-[var(--oa-ink-strong)]">
                        {copy.providers.google.title}
                      </span>
                      <span className="mt-1 block text-xs text-[var(--oa-muted)]">
                        {copy.providers.google.connectedDescription}
                      </span>
                    </div>
                    <span className="rounded-full border border-[rgba(19,121,91,0.18)] bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#166534]">
                      {copy.readyEyebrow}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="block w-full rounded-3xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-5 py-5 text-left text-sm font-semibold text-[var(--oa-muted)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="block text-base text-[var(--oa-ink-strong)]">
                        {copy.providers.google.title}
                      </span>
                      <span className="mt-1 block text-xs text-[var(--oa-muted)]">
                        {copy.providers.google.description}
                      </span>
                      <span className="mt-3 block text-xs text-[var(--oa-muted-soft)]">
                        {copy.providers.google.unavailableBody}
                      </span>
                    </div>
                    <span className="rounded-full border border-[var(--oa-border)] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--oa-muted)]">
                      {copy.providers.google.unavailableLabel}
                    </span>
                  </div>
                </div>
              )}

              {errorMessage ? (
                <p className="rounded-2xl border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] px-4 py-3 text-sm text-[#9a3412]">
                  {errorMessage}
                </p>
              ) : null}

              {successMessage ? (
                <p className="rounded-2xl border border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] px-4 py-3 text-sm text-[#166534]">
                  {successMessage}
                </p>
              ) : null}
            </div>

            <aside className="oa-panel-soft p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                {hasConnectedProvider ? copy.readyEyebrow : copy.pendingEyebrow}
              </p>
              <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                {hasConnectedProvider ? copy.readyTitle : copy.pendingTitle}
              </h2>
              <p className="mt-2 text-sm text-[var(--oa-muted)]">
                {hasConnectedProvider ? copy.readyBody : copy.pendingBody}
              </p>

              {hasConnectedProvider ? (
                <div className="mt-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                    {copy.connectedProvidersLabel}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {connectedProviders.map((provider) => (
                      <span
                        key={provider}
                        className="rounded-full border border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] px-3 py-1 text-xs font-semibold text-[var(--oa-accent-strong)]"
                      >
                        {copy.providers[provider].title}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <ul className="mt-5 space-y-3 text-sm text-[var(--oa-ink)]">
                  {copy.pendingSteps.map((step) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex flex-col gap-3">
                {hasConnectedProvider ? (
                  <Link
                    href="/analyzing"
                    data-track-events="cta_clicked"
                    data-track-section="connect-ads-primary"
                    data-track-cta-name={copy.primaryCtaLabel}
                    data-track-target-path="/analyzing"
                    className="oa-button-primary px-4 py-2 text-center text-sm"
                  >
                    {copy.primaryCtaLabel}
                  </Link>
                ) : null}
                <Link
                  href="/help"
                  data-track-events="cta_clicked"
                  data-track-section="connect-ads-secondary"
                  data-track-cta-name={copy.secondaryCtaLabel}
                  data-track-target-path="/help"
                  className="text-center text-sm text-[var(--oa-muted)] underline-offset-4 hover:text-[var(--oa-ink-strong)] hover:underline"
                >
                  {copy.secondaryCtaLabel}
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </GuidedFlowShell>
  );
}
