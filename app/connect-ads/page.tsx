import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { journeyCopy } from "@/lib/copy/journeyCopy";
import { loadPostConnectContext } from "@/lib/connect/load-post-connect-context";
import SalesSourceSetup from "./SalesSourceSetup";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type PostConnectWarning =
  | "post_connect_sync_failed"
  | "no_tracking_links_to_bind"
  | "inventory_without_bindings";

type SummaryLike = {
  headline: string;
  summary: string;
  nextAction:
    | "open_preview"
    | "review_bindings"
    | "create_first_link"
    | "retry_sync"
    | "wait_for_processing";
  warnings: PostConnectWarning[];
  inventory: {
    adAccountsFound: number;
    campaignsFound: number;
    adsFound: number;
    activeAdsFound: number;
  };
  binding: {
    matchedOrigins: number;
    unmatchedCampaigns: number;
    unmatchedAds: number;
    confidenceScore: number | null;
  };
};

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

function resolveStatusContent(params: {
  summary: SummaryLike | null;
  copy: typeof journeyCopy.connectAds;
}) {
  if (!params.summary) {
    return {
      eyebrow: params.copy.pendingEyebrow,
      title: params.copy.pendingTitle,
      body: params.copy.pendingBody,
    };
  }

  return {
    eyebrow: params.copy.currentStatusEyebrow,
    title: params.summary.headline,
    body: params.summary.summary,
  };
}

export default async function ConnectAdsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const copy = journeyCopy.connectAds;
  const params = await searchParams;
  const errorCode = toSingle(params.error);
  const connectedCode = toSingle(params.connected);
  const statusCode = toSingle(params.status);

  const preferredProvider =
    connectedCode === "meta" || connectedCode === "google"
      ? connectedCode
      : null;

  const context = await loadPostConnectContext({
    preferredProvider,
    oauthStatusCode: statusCode,
  });

  const hasConnectedProvider = context.hasConnectedProvider;
  const connectedProviders = context.connectedProviders;
  const summary = context.postConnectSummary;
  const hasRealGoogleConnection = connectedProviders.includes("google");
  const hasRealMetaConnection = connectedProviders.includes("meta");

  const primaryCta =
    context.destination && summary
      ? {
          href: context.destination,
          label: copy.nextActionLabels[summary.nextAction],
        }
      : null;

  const statusContent = resolveStatusContent({
    summary,
    copy,
  });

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
                    : errorCode
                      ? copy.errors.fallback
                      : null;

  const successMessage =
    hasConnectedProvider &&
    preferredProvider !== null &&
    statusCode === "success" &&
    connectedProviders.includes(preferredProvider)
      ? copy.successMessage
      : null;

  const googleNeedsConnectionMessage =
    preferredProvider === "google" &&
    statusCode === "success" &&
    !hasRealGoogleConnection
      ? "Google precisa ser conectado com OAuth real para confirmar esta fonte."
      : null;

  const disconnectedMessage =
    statusCode === "disconnected_meta"
      ? "Meta desconectado com sucesso. Seus links, leituras e histórico foram preservados."
      : statusCode === "disconnected_google"
        ? "Google desconectado com sucesso. Seus links, leituras e histórico foram preservados."
        : null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-8 text-[#E5E2E1] sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.18),transparent_38%)]"
      />

      <div className="relative mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="max-w-3xl">
            <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1] sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-3 text-sm leading-7 text-[#D5C4AB]/80">
              {copy.subtitle}
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <div className="space-y-6">
              <SalesSourceSetup />

              <section>
                <h2 className="text-lg font-semibold text-[#E5E2E1]">
                  {copy.mediaSectionTitle}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[#D5C4AB]/75">
                  {copy.mediaSectionDescription}
                </p>

                <div className="mt-3 space-y-3">
                  <form action="/api/connect/meta/auth" method="get">
                    <button
                      type="submit"
                      className="block w-full rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/80 px-4 py-4 text-left transition-colors hover:border-[#6B5B43] hover:bg-[#23211F]"
                    >
                      <span className="block text-base font-semibold text-[#E5E2E1]">
                        {copy.providers.meta.title}
                      </span>
                      <span className="mt-1 block text-sm text-[#D5C4AB]/80">
                        {copy.providers.meta.description}
                      </span>
                    </button>
                  </form>
                  {hasRealMetaConnection ? (
                    <form action="/api/connect/meta/disconnect" method="post">
                      <button
                        type="submit"
                        className="text-xs text-[#D5C4AB]/80 underline underline-offset-4 transition-colors hover:text-[#E5E2E1]"
                      >
                        Desconectar Meta
                      </button>
                    </form>
                  ) : null}

                  <form action="/api/connect/google/auth" method="get">
                    <button
                      type="submit"
                      className="block w-full rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/80 px-4 py-4 text-left transition-colors hover:border-[#6B5B43] hover:bg-[#23211F]"
                    >
                      <span className="block text-base font-semibold text-[#E5E2E1]">
                        {copy.providers.google.title}
                      </span>
                      <span className="mt-1 block text-sm text-[#D5C4AB]/80">
                        {copy.providers.google.description}
                      </span>
                    </button>
                  </form>
                  {hasRealGoogleConnection ? (
                    <form action="/api/connect/google/disconnect" method="post">
                      <button
                        type="submit"
                        className="text-xs text-[#D5C4AB]/80 underline underline-offset-4 transition-colors hover:text-[#E5E2E1]"
                      >
                        Desconectar Google
                      </button>
                    </form>
                  ) : null}

                  {hasRealMetaConnection || hasRealGoogleConnection ? (
                    <p className="text-xs text-[#D5C4AB]/70">
                      Desconectar remove o acesso à conta de anúncios, mas mantém seus links, leituras e histórico no Origem Ads.
                    </p>
                  ) : null}

                  <Link
                    href={copy.shopifySetup.href}
                    className="block w-full rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/80 px-4 py-4 text-left transition-colors hover:border-[#6B5B43] hover:bg-[#23211F]"
                  >
                    <span className="block text-base font-semibold text-[#E5E2E1]">
                      {copy.providers.shopify.title}
                    </span>
                    <span className="mt-1 block text-sm text-[#D5C4AB]/80">
                      {copy.providers.shopify.description}
                    </span>
                    <span className="mt-3 inline-flex rounded-full border border-[#FFB800]/20 bg-[#FFB800]/10 px-3 py-1 text-xs font-semibold text-[#FFDCA1]">
                      {copy.shopifySetup.ctaLabel}
                    </span>
                  </Link>
                </div>
              </section>

              {errorMessage ? (
                <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {errorMessage}
                </p>
              ) : null}

              {successMessage ? (
                <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                  {successMessage}
                </p>
              ) : null}

              {googleNeedsConnectionMessage ? (
                <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                  {googleNeedsConnectionMessage}
                </p>
              ) : null}

              {disconnectedMessage ? (
                <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                  {disconnectedMessage}
                </p>
              ) : null}
            </div>

            <aside className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                {statusContent.eyebrow}
              </p>
              <h2 className="mt-2 text-xl font-semibold text-[#E5E2E1]">
                {statusContent.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/80">
                {statusContent.body}
              </p>

              {hasConnectedProvider ? (
                <div className="mt-5 space-y-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                      {copy.connectedProvidersLabel}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {connectedProviders.map((provider) => (
                        <span
                          key={provider}
                          className="rounded-full border border-[#FFB800]/20 bg-[#FFB800]/10 px-3 py-1 text-xs font-semibold text-[#FFDCA1]"
                        >
                          {copy.providers[provider].title}
                        </span>
                      ))}
                    </div>
                  </div>

                  {summary ? (
                    <div className="grid gap-3 rounded-xl border border-[#514532]/60 bg-[#151515] p-4 text-sm text-[#EDE7DA]">
                      <div className="flex items-center justify-between gap-4">
                        <span>{copy.summaryLabels.connectedProvidersCount}</span>
                        <strong className="text-[#F7F3EE]">
                          {connectedProviders.length}
                        </strong>
                      </div>
                      {summary.inventory.campaignsFound > 0 ? (
                        <div className="flex items-center justify-between gap-4">
                          <span>{copy.summaryLabels.campaignsFound}</span>
                          <strong className="text-[#F7F3EE]">
                            {summary.inventory.campaignsFound}
                          </strong>
                        </div>
                      ) : null}
                      {summary.inventory.adsFound > 0 ? (
                        <div className="flex items-center justify-between gap-4">
                          <span>{copy.summaryLabels.adsFound}</span>
                          <strong className="text-[#F7F3EE]">
                            {summary.inventory.adsFound}
                          </strong>
                        </div>
                      ) : null}
                      {summary.binding.matchedOrigins > 0 ? (
                        <div className="flex items-center justify-between gap-4">
                          <span>{copy.summaryLabels.matchedOrigins}</span>
                          <strong className="text-[#F7F3EE]">
                            {summary.binding.matchedOrigins}
                          </strong>
                        </div>
                      ) : null}
                      {summary.binding.unmatchedCampaigns > 0 ? (
                        <div className="flex items-center justify-between gap-4">
                          <span>{copy.summaryLabels.unmatchedCampaigns}</span>
                          <strong className="text-[#F7F3EE]">
                            {summary.binding.unmatchedCampaigns}
                          </strong>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {summary?.warnings?.length ? (
                    <div className="space-y-2">
                      {summary.warnings.map((warning) => (
                        <p
                          key={warning}
                          className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-100"
                        >
                          {copy.warnings[warning]}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <ul className="mt-5 space-y-3 text-sm text-[#EDE7DA]">
                  {copy.pendingSteps.map((step) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#FFB800]" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex flex-col gap-3">
                {primaryCta?.label ? (
                  <Link
                    href={primaryCta.href}
                    className="rounded-xl bg-[#FFB800] px-4 py-2 text-center text-sm font-semibold text-[#271900]"
                  >
                    {primaryCta.label}
                  </Link>
                ) : null}

                <Link
                  href="/help"
                  className="rounded-xl border border-[#514532]/70 px-4 py-2 text-center text-sm text-[#E5E2E1]"
                >
                  {copy.secondaryCtaLabel}
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}

