import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import {
  resolveBillingSelection,
  resolveCommercialPlan,
  type CommercialPlan,
} from "@/lib/billingConfig";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? null;
  return null;
}

function pluralize(count: number, singular: string, plural: string) {
  return count === 1 ? singular : plural;
}

function formatCountChunk(count: number, singular: string, plural: string) {
  return `${count} ${pluralize(count, singular, plural)}`;
}

function resolvePaywallPlan(rawPlan: string | null): CommercialPlan {
  const normalized = resolveCommercialPlan(rawPlan);
  return normalized ?? "protecao";
}

function getPlanCopy(plan: CommercialPlan) {
  if (plan === "lucro") {
    return {
      eyebrow: "Plano Lucro",
      trialLine: "Cobrança mensal",
      finePrint: "Sem período gratuito.",
      unlocks: [
        "acompanhar sua conta com mais contexto",
        "ver onde aumentar com mais segurança",
        "seguir com mais clareza sobre o que revisar primeiro",
      ],
    };
  }

  return {
    eyebrow: "Plano Proteção",
    trialLine: "7 dias para testar com cartão",
    finePrint:
      "Cancele antes do 7º dia e não há cobrança. Após isso, a cobrança é automática.",
    unlocks: [
      "acompanhar onde parar antes de perder mais",
      "ajustar com mais segurança",
      "seguir com mais clareza sobre onde aumentar",
    ],
  };
}

function buildPaywallSummary(flowGate: Awaited<ReturnType<typeof evaluateOfficialFlowGateForCurrentTenant>>) {
  if (flowGate.previewMode === "full") {
    return "Você já viu o melhor sinal atual da sua conta e o ponto que ainda pede revisão. Agora abra a leitura completa para acompanhar isso com mais contexto e continuidade.";
  }

  if (flowGate.partialSignals.salesCount > 0) {
    return `${formatCountChunk(flowGate.partialSignals.salesCount, "venda", "vendas")} já apareceram em ${formatCountChunk(flowGate.partialSignals.trackingLinksCount, "link ativo", "links ativos")}. Agora a leitura completa ajuda a comparar melhor seus links e decidir com mais segurança.`;
  }

  if (flowGate.partialSignals.conversationsCount > 0) {
    return `${formatCountChunk(flowGate.partialSignals.conversationsCount, "conversa", "conversas")} já começaram a chegar em ${formatCountChunk(flowGate.partialSignals.trackingLinksCount, "link ativo", "links ativos")}. Agora a leitura completa ajuda a separar melhor o que merece crescer e o que pede revisão.`;
  }

  return `Sua conta já começou a mostrar movimento em ${formatCountChunk(flowGate.partialSignals.trackingLinksCount, "link ativo", "links ativos")}. A leitura completa organiza isso com mais clareza para decidir o que parar, ajustar ou aumentar.`;
}

function buildProofItems(flowGate: Awaited<ReturnType<typeof evaluateOfficialFlowGateForCurrentTenant>>) {
  const signalValue =
    flowGate.previewMode === "full"
      ? "Leitura comparativa pronta"
      : flowGate.partialSignals.salesCount > 0
        ? formatCountChunk(flowGate.partialSignals.salesCount, "venda", "vendas")
        : flowGate.partialSignals.conversationsCount > 0
          ? formatCountChunk(flowGate.partialSignals.conversationsCount, "conversa", "conversas")
          : formatCountChunk(flowGate.partialSignals.clickEventsCount, "clique", "cliques");

  return [
    {
      label: "Links",
      value: formatCountChunk(flowGate.partialSignals.trackingLinksCount, "link ativo", "links ativos"),
    },
    {
      label: "Sinal real",
      value: signalValue,
    },
    {
      label: "Ao abrir completo",
      value: "Mais clareza para parar, ajustar ou aumentar",
    },
  ];
}

export default async function PaywallPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const requestedPlan = resolvePaywallPlan(toSingle(params.plan));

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

  const hasCheckoutPrice = Boolean(
    billingSelection?.priceId && billingSelection.priceId !== "n/d"
  );

  const planCopy = getPlanCopy(requestedPlan);
  const proofItems = buildProofItems(flowGate);

  return (
    <main className="min-h-screen bg-[#0B0B0C] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="mx-auto max-w-4xl">
        <ProductNav />

        <section className="mt-4 rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              Leitura completa
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              Abra a leitura completa
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
              {buildPaywallSummary(flowGate)}
            </p>
          </div>

          <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
            {proofItems.map((item) => (
              <div
                key={item.label}
                className="rounded-[18px] border border-white/8 bg-white/[0.03] p-4 text-left"
              >
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
                  {item.label}
                </p>
                <p className="mt-2 text-sm font-medium leading-6 text-[#F7F3EE]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-10 max-w-xl rounded-[30px] border border-[#6E5520]/65 bg-[linear-gradient(180deg,rgba(28,28,28,0.96),rgba(18,18,18,0.96))] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.34)] sm:p-8">
            <div className="text-center">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/80">
                {planCopy.eyebrow}
              </p>

              <p className="mt-3 text-4xl font-semibold text-[#F7F3EE]">
                {billingSelection?.displayPrice ?? "n/d"}
              </p>

              <p className="mt-3 text-sm text-[#D5C4AB]/82">
                {planCopy.trialLine}
              </p>
            </div>

            <div className="mt-8 space-y-3">
              {planCopy.unlocks.map((item) => (
                <div
                  key={item}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-[#D5C4AB]/82"
                >
                  {item}
                </div>
              ))}
            </div>

            <p className="mt-6 text-center text-xs leading-6 text-[#D5C4AB]/72">
              {planCopy.finePrint}
            </p>

            {!hasCheckoutPrice ? (
              <p className="mt-2 text-center text-xs text-[#D5C4AB]/72">
                Alguns dados de checkout podem variar neste ambiente.
              </p>
            ) : null}
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-md flex-col items-center gap-4">
            <form
              action="/api/billing/checkout-session"
              method="post"
              className="w-full"
            >
              <input type="hidden" name="plan" value={requestedPlan} />
              <input
                type="hidden"
                name="bucket"
                value={billingSelection?.bucket ?? ""}
              />

              <button
                type="submit"
                className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:bg-[#F5C443] focus:outline-none focus:ring-2 focus:ring-[#FFB800]/40"
              >
                Abrir leitura completa
              </button>
            </form>

            <Link
              href="/preview"
              className="inline-flex min-h-12 items-center justify-center rounded-2xl px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
            >
              Voltar para a prévia
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
