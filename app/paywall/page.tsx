import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { paywallCopy } from "@/lib/copy/paywallCopy";
import {
  resolveBillingSelection,
  resolveCommercialPlan,
  type CommercialPlan,
} from "@/lib/billingConfig";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

function resolvePaywallPlan(rawPlan: string | null): CommercialPlan {
  const normalized = resolveCommercialPlan(rawPlan);
  return normalized ?? "protecao";
}

export default async function PaywallPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const requestedPlan = resolvePaywallPlan(toSingle(params.plan));
  const activationRequested = toSingle(params.entry) === "activation_requested";

  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpaywall");
  }

  if (flowGate.hasActiveSubscription) {
    redirect("/dashboard");
  }

  const requestHeaders = await headers();
  const billingSelection = resolveBillingSelection({
    plan: requestedPlan,
    countryCode: requestHeaders.get("x-vercel-ip-country"),
    acceptLanguage: requestHeaders.get("accept-language"),
  });

  const copy = paywallCopy;
  const hasCheckoutPrice = Boolean(
    billingSelection?.priceId && billingSelection.priceId !== "n/d"
  );

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="mx-auto max-w-4xl">
        <ProductNav />

        <section className="mt-4 rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <p className="text-xs uppercase tracking-[0.2em] text-[#F7D77A]">
            {copy.hero.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-[#F7F3EE] sm:text-4xl">
            {copy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-[#D5C4AB]/82 sm:text-base">
            {copy.hero.subtitle}
          </p>
          <p className="mt-2 max-w-3xl text-sm text-[#D5C4AB]/72">
            Voce ja viu a primeira leitura. A visao completa e onde isso vira
            acompanhamento e decisao.
          </p>

          <div className="mt-6 rounded-2xl border border-[#7B5D1D]/55 bg-[#FFB800]/10 p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-[#F7D77A]">
              {copy.note.title}
            </p>
            <p className="mt-2 text-sm text-[#F7F3EE]">{copy.note.body}</p>
          </div>

          <ul className="mt-8 space-y-3 rounded-3xl border border-[#514532]/70 bg-[#171717]/85 p-5 text-sm text-[#F7F3EE]">
            {copy.bullets.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#F7D77A]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div
            className="mt-6 rounded-2xl border border-[#7B5D1D]/55 bg-[#FFB800]/10 p-4 text-sm text-[#E9DBBC]"
            data-monetization-entry="official-paywall"
          >
            <p className="text-xs uppercase tracking-[0.14em] text-[#F7D77A]">
              Entrada oficial de ativacao
            </p>
            <p className="mt-2">
              Este paywall e o ponto oficial de monetizacao do fluxo.
            </p>
            <p className="mt-2">
              Plano: <strong>{billingSelection?.plan ?? requestedPlan}</strong> · Preco:{" "}
              <strong>{billingSelection?.displayPrice ?? "n/d"}</strong>
            </p>
            {!hasCheckoutPrice ? (
              <p className="mt-2 text-xs text-[#D5C4AB]/85">
                Alguns dados de checkout podem variar neste ambiente.
              </p>
            ) : null}
          </div>

          {activationRequested ? (
            <div className="mt-4 rounded-xl border border-[#514532]/80 bg-[#171717] p-4 text-sm text-[#D5C4AB]/88">
              Entrada de ativacao confirmada neste ponto oficial.
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <form action="/api/billing/checkout-session" method="post">
              <input type="hidden" name="plan" value={requestedPlan} />
              <input type="hidden" name="bucket" value={billingSelection?.bucket ?? ""} />
              <button
                type="submit"
                className="rounded-xl bg-[#FFB800] px-4 py-3 text-sm font-semibold text-[#2A1A00] transition hover:bg-[#F5C443]"
              >
                {copy.primaryCtaLabel}
              </button>
            </form>
            <Link
              href="/preview"
              className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-3 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
            >
              {copy.secondaryCtaLabel}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
