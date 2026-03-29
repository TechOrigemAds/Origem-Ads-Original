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

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
            {copy.hero.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            {copy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-300">
            {copy.hero.subtitle}
          </p>

          <div className="mt-6 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-cyan-200">
              {copy.note.title}
            </p>
            <p className="mt-2 text-sm text-slate-100">{copy.note.body}</p>
          </div>

          <ul className="mt-8 space-y-3 rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-100">
            {copy.bullets.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cyan-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div
            className="mt-6 rounded-2xl border border-amber-300/25 bg-amber-500/10 p-4 text-sm text-amber-100"
            data-monetization-entry="official-paywall"
          >
            <p className="text-xs uppercase tracking-[0.14em] text-amber-200">
              Contrato oficial de ativação
            </p>
            <p className="mt-2">
              Este paywall é o ponto oficial de monetização do fluxo.
            </p>
            <p className="mt-2">
              Plano: <strong>{billingSelection?.plan ?? requestedPlan}</strong> · Preço:{" "}
              <strong>{billingSelection?.displayPrice ?? "n/d"}</strong> · price_id lógico:{" "}
              <strong>{billingSelection?.priceId ?? "n/d"}</strong>
            </p>
            <p className="mt-2">
              Checkout Stripe real ainda não conectado neste ambiente.
            </p>
          </div>

          {activationRequested ? (
            <div className="mt-4 rounded-xl border border-white/15 bg-white/5 p-4 text-sm text-slate-200">
              Solicitação de ativação recebida neste ponto oficial. Próximo passo: plugar o
              checkout real nesta mesma tela, sem rota paralela.
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <form action="/api/billing/checkout-session" method="post">
              <input type="hidden" name="plan" value={requestedPlan} />
              <input type="hidden" name="bucket" value={billingSelection?.bucket ?? ""} />
              <button
                type="submit"
                className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-950"
              >
                Ativar assinatura
              </button>
            </form>
            <Link
              href="/preview"
              className="rounded-xl border border-white/20 px-4 py-3 text-sm text-white"
            >
              {copy.secondaryCtaLabel}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
