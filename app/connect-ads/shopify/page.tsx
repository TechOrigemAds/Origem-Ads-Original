import Link from "next/link";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { journeyCopy } from "@/lib/copy/journeyCopy";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

type SearchParamsValue = string | string[] | undefined;
type SearchParamsRecord = Record<string, SearchParamsValue>;
type SearchParamsInput = Promise<SearchParamsRecord> | SearchParamsRecord | undefined;

type TenantWebhookConfig = {
  id: string;
  store_domain: string | null;
  webhook_secret: string | null;
};

function toSingle(value: SearchParamsValue): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

async function resolveSearchParams(
  input: SearchParamsInput
): Promise<SearchParamsRecord> {
  if (!input) {
    return {};
  }

  return await Promise.resolve(input);
}

function normalizeShopifyDomain(value: string): string | null {
  const trimmed = value.trim().toLowerCase();

  if (!trimmed) {
    return null;
  }

  const withoutProtocol = trimmed.replace(/^https?:\/\//, "");
  const hostCandidate = withoutProtocol.split("/")[0]?.trim() ?? "";

  if (!hostCandidate || hostCandidate.includes(" ")) {
    return null;
  }

  try {
    const normalized = new URL(`https://${hostCandidate}`);
    return normalized.hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function resolveAppOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const forwardedProto = requestHeaders.get("x-forwarded-proto")?.trim();
  const forwardedHost = requestHeaders.get("x-forwarded-host")?.trim();
  const host = forwardedHost || requestHeaders.get("host")?.trim();

  if (host) {
    return `${forwardedProto || "https"}://${host}`;
  }

  const envOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.APP_ORIGIN?.trim() ||
    "";

  return envOrigin || "http://localhost:3000";
}

async function getTenantWebhookConfig(): Promise<TenantWebhookConfig | null> {
  const supabase = await createClient();
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return null;
  }

  const { data: tenantId, error: tenantError } = await supabase.rpc(
    "get_user_tenant"
  );

  if (tenantError || !tenantId) {
    return null;
  }

  const { data, error } = await admin
    .from("tenants")
    .select("id, store_domain, webhook_secret")
    .eq("id", tenantId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as TenantWebhookConfig;
}

async function saveStoreDomainAction(formData: FormData) {
  "use server";

  const normalizedDomain = normalizeShopifyDomain(
    String(formData.get("store_domain") ?? "")
  );

  if (!normalizedDomain) {
    redirect("/connect-ads/shopify?status=invalid_domain");
  }

  const supabase = await createClient();
  const admin = getSupabaseAdminClient();

  if (!admin) {
    redirect("/connect-ads/shopify?status=env_missing");
  }

  const { data: tenantId, error: tenantError } = await supabase.rpc(
    "get_user_tenant"
  );

  if (tenantError || !tenantId) {
    redirect("/login?next=%2Fconnect-ads%2Fshopify");
  }

  const { error } = await admin
    .from("tenants")
    .update({
      store_domain: normalizedDomain,
      platform: "shopify",
    })
    .eq("id", tenantId);

  if (error) {
    redirect("/connect-ads/shopify?status=save_failed");
  }

  revalidatePath("/connect-ads/shopify");
  redirect("/connect-ads/shopify?status=saved");
}

export default async function ShopifyConnectGuidePage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  const copy = journeyCopy.shopifyGuide;
  const params = await resolveSearchParams(searchParams);
  const status = toSingle(params.status);
  const tenant = await getTenantWebhookConfig();

  if (!tenant) {
    redirect("/login?next=%2Fconnect-ads%2Fshopify");
  }

  const appOrigin = await resolveAppOrigin();
  const webhookEndpoint = `${appOrigin}/api/webhooks/sale?provider=shopify`;
  const webhookSecret = tenant.webhook_secret ?? "Nao disponivel neste ambiente";
  const configuredDomain = tenant.store_domain?.trim() || "";

  const statusMessage =
    status === "saved"
      ? copy.status.saved
      : status === "invalid_domain"
        ? copy.status.invalid_domain
        : status === "save_failed"
          ? copy.status.save_failed
          : status === "env_missing"
            ? copy.status.env_missing
            : null;

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="max-w-4xl">
            <p className="text-xs uppercase tracking-[0.2em] text-amber-200">
              {copy.eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-3 text-sm text-slate-300">{copy.subtitle}</p>
          </div>

          {statusMessage ? (
            <div className="mt-6 rounded-2xl border border-amber-300/25 bg-amber-500/10 p-4 text-sm text-amber-100">
              {statusMessage}
            </div>
          ) : null}

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
            <div className="space-y-4">
              {copy.steps.map((step) => (
                <article
                  key={step.number}
                  className="rounded-3xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="max-w-xl">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/30 bg-amber-500/10 text-sm font-semibold text-amber-100">
                          {step.number}
                        </span>
                        <div>
                          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                            {copy.cards.browserLabel}
                          </p>
                          <h2 className="text-lg font-semibold text-white">
                            {step.title}
                          </h2>
                        </div>
                      </div>
                      <p className="mt-4 text-sm text-slate-300">{step.body}</p>
                    </div>

                    <div className="w-full max-w-md rounded-2xl border border-[#514532]/80 bg-[#171717] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
                      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" />
                        <p className="ml-2 text-xs text-slate-400">
                          {step.shotTitle}
                        </p>
                      </div>

                      <div className="mt-4 space-y-3">
                        {step.shotLines.map((line, index) => (
                          <div
                            key={`${step.number}-${line}`}
                            className={`rounded-xl border px-3 py-2 text-sm ${
                              index === 1
                                ? "border-amber-300/40 bg-amber-500/10 text-amber-100"
                                : "border-white/10 bg-white/[0.03] text-slate-200"
                            }`}
                          >
                            {line}
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 rounded-xl border border-cyan-300/20 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
                        {step.focusLabel}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <aside className="space-y-4">
              <section className="rounded-3xl border border-amber-300/20 bg-gradient-to-br from-amber-500/10 to-[#1b1408] p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                <p className="text-xs uppercase tracking-[0.16em] text-amber-200">
                  {copy.cards.detailsLabel}
                </p>

                <ul className="mt-4 space-y-4">
                  <li className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      {copy.cards.domainLabel}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm text-white">
                      {configuredDomain || "Ainda nao confirmado"}
                    </p>
                  </li>

                  <li className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      {copy.cards.endpointLabel}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm text-white">
                      {webhookEndpoint}
                    </p>
                  </li>

                  <li className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      {copy.cards.secretLabel}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm text-white">
                      {webhookSecret}
                    </p>
                  </li>
                </ul>

                <div className="mt-5 rounded-2xl border border-white/10 bg-[#0b1220]/70 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-cyan-200">
                    {configuredDomain
                      ? copy.cards.configuredDomainTitle
                      : copy.cards.missingDomainTitle}
                  </p>
                  <p className="mt-2 text-sm text-slate-200">
                    {configuredDomain
                      ? copy.cards.configuredDomainBody
                      : copy.cards.missingDomainBody}
                  </p>
                </div>
              </section>

              <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <form action={saveStoreDomainAction} className="space-y-4">
                  <div>
                    <label
                      htmlFor="store_domain"
                      className="text-sm font-medium text-white"
                    >
                      {copy.cards.storeDomainInputLabel}
                    </label>
                    <p className="mt-2 text-sm text-slate-300">
                      {copy.cards.storeDomainInputHelp}
                    </p>
                  </div>

                  <input
                    id="store_domain"
                    name="store_domain"
                    type="text"
                    defaultValue={configuredDomain}
                    placeholder="sua-loja.myshopify.com"
                    className="w-full rounded-2xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-amber-300/40"
                  />

                  <button
                    type="submit"
                    className="w-full rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-[#2A1A00] transition-transform hover:translate-y-[-1px]"
                  >
                    {copy.cards.saveDomainLabel}
                  </button>
                </form>
              </section>

              <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                  {copy.cards.noteTitle}
                </p>
                <p className="mt-3 text-sm text-slate-300">{copy.cards.noteBody}</p>

                <div className="mt-5 flex flex-col gap-3">
                  <Link
                    href="/connect-ads"
                    className="rounded-2xl border border-white/15 px-4 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-white/[0.04]"
                  >
                    {copy.actions.backLabel}
                  </Link>

                  <Link
                    href="/dashboard/tracking-links"
                    className="rounded-2xl bg-amber-400 px-4 py-3 text-center text-sm font-semibold text-[#2A1A00] transition-transform hover:translate-y-[-1px]"
                  >
                    {copy.actions.forwardLabel}
                  </Link>
                </div>
              </section>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}