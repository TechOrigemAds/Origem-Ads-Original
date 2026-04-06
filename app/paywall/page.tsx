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
import {
  getInsightContext,
  type InsightDecision,
} from "@/lib/onboarding/insight-context";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type PaywallSignal = {
  eyebrow: string;
  title: string;
  summary: string;
  evidence: string;
  badge: string;
  tone: "good" | "review" | "neutral";
};

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? null;
  return null;
}

function resolvePaywallPlan(rawPlan: string | null): CommercialPlan {
  const normalized = resolveCommercialPlan(rawPlan);
  return normalized ?? "protecao";
}

function shortId(value: string | null): string {
  if (!value) return "";
  return value.slice(0, 8);
}

function deriveTone(
  decisionCode: InsightDecision["decisionCode"]
): "good" | "review" | "neutral" {
  if (decisionCode === "SCALE") return "good";
  if (decisionCode === "PAUSE" || decisionCode === "ADJUST") return "review";
  return "neutral";
}

function deriveBadge(
  decisionCode: InsightDecision["decisionCode"]
): string {
  if (decisionCode === "SCALE") return "Bom sinal";
  if (decisionCode === "PAUSE") return "Parar";
  if (decisionCode === "ADJUST") return "Revisar";
  return "Observar";
}

function deriveEyebrow(
  decision: InsightDecision,
  index: number
): string {
  if (decision.decisionCode === "SCALE") {
    return index === 0 ? "Melhor começo até agora" : "Também mostra bom sinal";
  }

  if (decision.decisionCode === "PAUSE" || decision.decisionCode === "ADJUST") {
    return "Pede revisão";
  }

  return index === 0 ? "Leitura inicial" : "Próximo sinal";
}

function deriveHeadline(count: number, fallback: string): string {
  if (count >= 2) return "Já apareceu uma diferença real";
  if (count === 1) return "Sua leitura já começou";
  return fallback || "Sua primeira leitura já está pronta";
}

function normalizeDecisionTitle(decision: InsightDecision): string {
  if (decision.adId) {
    return `Anúncio ${shortId(decision.adId)}`;
  }

  return decision.title;
}

async function loadPaywallSignals(): Promise<{
  source: "dashboard" | "ad_signals" | "heuristic";
  headline: string;
  supportText: string;
  trustNote: string;
  signals: PaywallSignal[];
}> {
  const context = await getInsightContext();
  const topDecisions = context.decisions.slice(0, 2);

  if (topDecisions.length > 0) {
    return {
      source: context.source,
      headline: deriveHeadline(topDecisions.length, context.headline),
      supportText:
        context.summary || "Sua leitura inicial já começou a ganhar forma.",
      trustNote: context.trustNote || "Baseado na sua leitura inicial.",
      signals: topDecisions.map((decision, index) => ({
        eyebrow: deriveEyebrow(decision, index),
        title: normalizeDecisionTitle(decision),
        summary: decision.reason,
        evidence: decision.evidence,
        badge: deriveBadge(decision.decisionCode),
        tone: deriveTone(decision.decisionCode),
      })),
    };
  }

  return {
    source: context.source,
    headline: context.headline || "Sua primeira leitura já está pronta",
    supportText:
      context.summary || "Sua leitura inicial já começou a ganhar forma.",
    trustNote: context.trustNote || "Baseado na sua leitura inicial.",
    signals: [],
  };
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

  const paywallData = await loadPaywallSignals();

  if (paywallData.source === "heuristic") {
    redirect("/dashboard/tracking-links/new");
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

  return (
    <main className="min-h-screen bg-[#0B0B0C] px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="mx-auto max-w-4xl">
        <ProductNav />

        <section className="mt-4 rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#F7D77A]/90">
              Sua primeira leitura
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-[#F7F3EE] sm:text-5xl md:text-6xl">
              {paywallData.headline}
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#D5C4AB]/78 sm:text-lg">
              {paywallData.supportText}
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-3xl rounded-[30px] border border-white/10 bg-white/[0.04] p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.02),0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-sm sm:p-6">
            <div className="mb-5 text-center">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/45">
                Leitura inicial
              </p>
            </div>

            {paywallData.signals.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {paywallData.signals.map((signal) => (
                  <SignalCard
                    key={`${signal.eyebrow}-${signal.title}`}
                    tone={signal.tone}
                    eyebrow={signal.eyebrow}
                    title={signal.title}
                    summary={signal.summary}
                    evidence={signal.evidence}
                    badge={signal.badge}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-[24px] border border-white/10 bg-black/20 p-6 text-center">
                <p className="text-xl font-semibold tracking-[-0.03em] text-[#F7F3EE]">
                  Sua leitura inicial já está pronta
                </p>
                <p className="mt-3 text-sm leading-6 text-[#D5C4AB]/78">
                  Abra a leitura completa para ver com mais clareza o que revisar,
                  ajustar ou aumentar.
                </p>
              </div>
            )}

            <div className="mt-6 border-t border-white/10 pt-6 text-center">
              <p className="text-2xl font-medium tracking-[-0.03em] text-[#F7F3EE] sm:text-3xl">
                Você já saiu do escuro.
              </p>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-white/45">
                {paywallData.trustNote}
              </p>
            </div>
          </div>

          <div className="mx-auto mt-10 max-w-xl text-center">
            <h2 className="text-xl font-medium tracking-[-0.03em] text-[#F7F3EE] sm:text-2xl">
              Ao abrir a leitura completa, você vê com mais clareza
            </h2>

            <ul className="mt-5 space-y-3 text-sm leading-6 text-[#D5C4AB]/72 sm:text-base">
              <li>qual anúncio já mostra melhor resposta</li>
              <li>onde vale revisar antes de investir mais</li>
              <li>o que ajustar, observar ou aumentar</li>
            </ul>
          </div>

          <div className="mx-auto mt-8 max-w-xl rounded-2xl border border-[#7B5D1D]/55 bg-[#FFB800]/10 p-4 text-center">
            <p className="text-xs uppercase tracking-[0.14em] text-[#F7D77A]">
              Abra a leitura completa
            </p>

            <p className="mt-2 text-sm text-[#F7F3EE]">
              Você já viu o começo. Agora acompanhe com mais clareza o que
              revisar, ajustar ou aumentar.
            </p>

            <p className="mt-2 text-sm text-[#E9DBBC]">
              Plano: <strong>{billingSelection?.plan ?? requestedPlan}</strong> ·{" "}
              Preço: <strong>{billingSelection?.displayPrice ?? "n/d"}</strong>
            </p>

            {!hasCheckoutPrice ? (
              <p className="mt-2 text-xs text-[#D5C4AB]/85">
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
                className="inline-flex w-full items-center justify-center rounded-full bg-[#FFB800] px-6 py-4 text-base font-semibold text-[#2A1A00] transition hover:bg-[#F5C443] focus:outline-none focus:ring-2 focus:ring-[#FFB800]/40"
              >
                Abrir leitura completa
              </button>
            </form>

            <Link
              href="/preview"
              className="text-sm font-medium text-white/55 transition hover:text-white/80"
            >
              Voltar para a prévia
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function SignalCard({
  tone,
  eyebrow,
  title,
  summary,
  evidence,
  badge,
}: {
  tone: "good" | "review" | "neutral";
  eyebrow: string;
  title: string;
  summary: string;
  evidence: string;
  badge: string;
}) {
  const toneClasses =
    tone === "good"
      ? {
          shell:
            "border-emerald-400/20 bg-emerald-400/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
          badge:
            "bg-emerald-400/14 text-emerald-200 ring-1 ring-emerald-300/20",
          dot: "bg-emerald-300",
        }
      : tone === "review"
      ? {
          shell:
            "border-amber-400/20 bg-amber-400/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
          badge:
            "bg-amber-400/14 text-amber-100 ring-1 ring-amber-300/20",
          dot: "bg-amber-300",
        }
      : {
          shell:
            "border-white/10 bg-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
          badge: "bg-white/10 text-white/75 ring-1 ring-white/10",
          dot: "bg-white/60",
        };

  return (
    <div className={`rounded-[24px] border p-5 text-left ${toneClasses.shell}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
            {eyebrow}
          </p>
          <h3 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F7F3EE]">
            {title}
          </h3>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${toneClasses.badge}`}
        >
          <span className={`h-2 w-2 rounded-full ${toneClasses.dot}`} />
          {badge}
        </span>
      </div>

      <p className="mt-5 text-sm leading-6 text-[#D5C4AB]/82">{summary}</p>
      <p className="mt-4 text-xs leading-6 text-white/40">{evidence}</p>
    </div>
  );
}