import Link from "next/link";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { journeyCopy } from "@/lib/copy/journeyCopy";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import CopyValueButton from "@/components/connect/CopyValueButton";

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
    <main className="min-h-screen bg-[#0E0E0E] px-4 py-8 text-[#E5E2E1] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="max-w-4xl">
            <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1] sm:text-4xl">
              {copy.title}
            </h1>
          </div>

          {statusMessage ? (
            <div className="mt-6 rounded-2xl border border-[#FFB800]/25 bg-[#FFB800]/10 p-4 text-sm text-[#FFDCA1]">
              {statusMessage}
            </div>
          ) : null}

          <div className="mt-6 space-y-5">
            <section className="rounded-3xl border border-[#514532]/60 bg-[#1C1B1B]/70 p-5">
              <form action={saveStoreDomainAction} className="space-y-4">
                <div>
                  <label
                    htmlFor="store_domain"
                    className="text-sm font-medium text-[#E5E2E1]"
                  >
                    {copy.cards.storeDomainInputLabel}
                  </label>
                  <p className="mt-2 text-sm text-[#D5C4AB]/80">
                    {copy.cards.storeDomainInputHelp}
                  </p>
                </div>

                <input
                  id="store_domain"
                  name="store_domain"
                  type="text"
                  defaultValue={configuredDomain}
                  placeholder="sua-loja.myshopify.com"
                  className="w-full rounded-2xl border border-[#514532]/70 bg-[#0E0E0E] px-4 py-3 text-sm text-[#E5E2E1] outline-none transition-colors placeholder:text-[#D5C4AB]/45 focus:border-[#FFB800]/40"
                />

                <button
                  type="submit"
                  className="w-full rounded-2xl bg-[#FFB800] px-4 py-3 text-sm font-semibold text-[#271900] transition-transform hover:translate-y-[-1px]"
                >
                  {copy.cards.saveDomainLabel}
                </button>
              </form>
            </section>

            <section className="rounded-3xl border border-[#514532]/60 bg-[#151515] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
              <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                {copy.cards.detailsLabel}
              </p>

              <ul className="mt-4 space-y-4">
                <li className="rounded-2xl border border-[#514532]/60 bg-[#1C1B1B]/80 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                        {copy.cards.domainLabel}
                      </p>
                      <p className="mt-2 break-all font-mono text-sm text-[#E5E2E1]">
                        {configuredDomain || "Ainda nao confirmado"}
                      </p>
                    </div>

                    <CopyValueButton
                      value={configuredDomain}
                      disabled={!configuredDomain}
                    />
                  </div>
                </li>

                <li className="rounded-2xl border border-[#514532]/60 bg-[#1C1B1B]/80 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                        {copy.cards.endpointLabel}
                      </p>
                      <p className="mt-2 break-all font-mono text-sm text-[#E5E2E1]">
                        {webhookEndpoint}
                      </p>
                    </div>

                    <CopyValueButton value={webhookEndpoint} />
                  </div>
                </li>

                <li className="rounded-2xl border border-[#514532]/60 bg-[#1C1B1B]/80 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                        {copy.cards.secretLabel}
                      </p>
                      <p className="mt-2 break-all font-mono text-sm text-[#E5E2E1]">
                        {webhookSecret}
                      </p>
                    </div>

                    <CopyValueButton
                      value={webhookSecret}
                      disabled={webhookSecret === "Nao disponivel neste ambiente"}
                    />
                  </div>
                </li>
              </ul>
            </section>

            <div className="space-y-4">
              {copy.steps.map((step) => (
                <article
                  key={step.number}
                  className="rounded-3xl border border-[#514532]/60 bg-[#1C1B1B]/70 p-5"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="max-w-xl">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#FFB800]/25 bg-[#FFB800]/10 text-sm font-semibold text-[#FFDCA1]">
                          {step.number}
                        </span>
                        <div>
                          <h2 className="text-lg font-semibold text-[#E5E2E1]">
                            {step.title}
                          </h2>
                        </div>
                      </div>
                    </div>

                    <div className="w-full max-w-md rounded-2xl border border-[#514532]/70 bg-[#151515] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
                      <div className="flex items-center gap-2 border-b border-[#514532]/50 pb-3">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" />
                        <p className="ml-2 text-xs text-[#D5C4AB]/60">
                          {step.shotTitle}
                        </p>
                      </div>

                      <div className="mt-4 space-y-3">
                        {step.shotLines.map((line, index) => (
                          <div
                            key={`${step.number}-${line}`}
                            className={`rounded-xl border px-3 py-2 text-sm ${
                              index === 1
                                ? "border-[#FFB800]/30 bg-[#FFB800]/10 text-[#FFDCA1]"
                                : "border-[#514532]/60 bg-[#1C1B1B]/80 text-[#E5E2E1]"
                            }`}
                          >
                            {line}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <section className="rounded-3xl border border-[#514532]/60 bg-[#1C1B1B]/70 p-5">
              <div className="flex flex-col gap-3">
                <Link
                  href="/connect-ads"
                  className="rounded-2xl border border-[#514532]/70 px-4 py-3 text-center text-sm font-medium text-[#E5E2E1] transition-colors hover:bg-[#23211F]"
                >
                  {copy.actions.backLabel}
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-2xl bg-[#FFB800] px-4 py-3 text-center text-sm font-semibold text-[#271900] transition-transform hover:translate-y-[-1px]"
                >
                  {copy.actions.forwardLabel}
                </Link>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}




