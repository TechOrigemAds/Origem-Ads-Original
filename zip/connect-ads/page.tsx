import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { journeyCopy } from "@/lib/copy/journeyCopy";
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
  const copy = journeyCopy.connectAds;
  const params = await searchParams;
  const errorCode = toSingle(params.error);
  const connectedCode = toSingle(params.connected);
  const statusCode = toSingle(params.status);
  const connectedProviders = await getConnectedProviders();
  const hasConnectedProvider = connectedProviders.length > 0;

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
    hasConnectedProvider && connectedCode === "meta" && statusCode === "success"
      ? copy.successMessage
      : null;

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
              {copy.eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-3 text-sm text-slate-300">{copy.subtitle}</p>
          </div>

          <div className="mt-8 overflow-hidden rounded-full bg-white/10">
            <div className="h-2 w-2/3 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" />
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(260px,0.9fr)]">
            <div className="space-y-3">
              <form action="/api/connect/meta/auth" method="get">
                <button
                  type="submit"
                  className="block w-full rounded-2xl border border-blue-400/40 bg-blue-500/15 px-4 py-4 text-left text-sm font-semibold text-blue-100 transition-colors hover:bg-blue-500/25"
                >
                  <span className="block text-base text-white">
                    {copy.providers.meta.title}
                  </span>
                  <span className="mt-1 block text-xs text-blue-100/80">
                    {copy.providers.meta.description}
                  </span>
                </button>
              </form>

              <form action="/api/ads/google/connect" method="get">
                <button
                  type="submit"
                  className="block w-full rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-4 text-left text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/25"
                >
                  <span className="block text-base text-white">
                    {copy.providers.google.title}
                  </span>
                  <span className="mt-1 block text-xs text-emerald-100/80">
                    {copy.providers.google.description}
                  </span>
                </button>
              </form>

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
            </div>

            <aside className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                {hasConnectedProvider ? copy.readyEyebrow : copy.pendingEyebrow}
              </p>
              <h2 className="mt-2 text-xl font-semibold text-white">
                {hasConnectedProvider ? copy.readyTitle : copy.pendingTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                {hasConnectedProvider ? copy.readyBody : copy.pendingBody}
              </p>

              {hasConnectedProvider ? (
                <div className="mt-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                    {copy.connectedProvidersLabel}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {connectedProviders.map((provider) => (
                      <span
                        key={provider}
                        className="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-100"
                      >
                        {copy.providers[provider].title}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <ul className="mt-5 space-y-3 text-sm text-slate-200">
                  {copy.pendingSteps.map((step) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cyan-300" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex flex-col gap-3">
                {hasConnectedProvider ? (
                  <Link
                    href="/analyzing"
                    className="rounded-xl bg-cyan-400 px-4 py-2 text-center text-sm font-semibold text-slate-950"
                  >
                    {copy.primaryCtaLabel}
                  </Link>
                ) : null}
                <Link
                  href="/help"
                  className="rounded-xl border border-white/20 px-4 py-2 text-center text-sm text-white"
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
