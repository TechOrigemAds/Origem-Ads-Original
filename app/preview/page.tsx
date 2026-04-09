import Link from "next/link";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import {
  getInsightContext,
  type InsightComparisonReason,
  type InsightDecision,
} from "@/lib/onboarding/insight-context";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

type PreviewTone = "good" | "review" | "observe";

function toneClasses(tone: PreviewTone) {
  if (tone === "good") {
    return {
      shell: "border-emerald-400/20 bg-emerald-400/[0.06]",
      badge: "bg-emerald-400/14 text-emerald-200 ring-1 ring-emerald-300/20",
      dot: "bg-emerald-300",
      badgeText: "Melhor sinal",
    };
  }

  if (tone === "review") {
    return {
      shell: "border-amber-400/20 bg-amber-400/[0.06]",
      badge: "bg-amber-400/14 text-amber-100 ring-1 ring-amber-300/20",
      dot: "bg-amber-300",
      badgeText: "Revisar agora",
    };
  }

  return {
    shell: "border-white/10 bg-white/[0.03]",
    badge: "bg-white/10 text-white/75 ring-1 ring-white/10",
    dot: "bg-white/60",
    badgeText: "Observar",
  };
}

function toPreviewTone(decision: InsightDecision): PreviewTone {
  if (decision.decisionCode === "SCALE") {
    return "good";
  }

  if (decision.decisionCode === "PAUSE" || decision.decisionCode === "ADJUST") {
    return "review";
  }

  return "observe";
}

function resolveFallbackRoute(reason: InsightComparisonReason | null): string {
  if (reason === "heuristic_source_only") {
    return "/dashboard/tracking-links/new";
  }

  return "/dashboard/tracking-links";
}

function resolvePartialNextStep(reason: InsightComparisonReason | null): {
  href: string;
  label: string;
} {
  if (reason === "insufficient_distinct_items") {
    return {
      href: "/dashboard/tracking-links/new",
      label: "Criar nova origem",
    };
  }

  if (reason === "no_review_signal" || reason === "no_growth_signal") {
    return {
      href: "/connect-ads",
      label: "Conectar Meta e Google",
    };
  }

  return {
    href: "/dashboard/tracking-links",
    label: "Ver minhas origens",
  };
}

function buildSignalCopy(params: {
  decision: InsightDecision;
  eyebrow: string;
}): {
  eyebrow: string;
  title: string;
  summary: string;
  evidence: string;
  tone: PreviewTone;
} {
  return {
    eyebrow: params.eyebrow,
    title: params.decision.title,
    summary: params.decision.reason,
    evidence: params.decision.evidence,
    tone: toPreviewTone(params.decision),
  };
}

export default async function PreviewPage() {
  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpreview");
  }

  if (flowGate.hasActiveSubscription) {
    redirect("/dashboard");
  }

  if (flowGate.previewMode === "none") {
    redirect(resolveFallbackRoute(flowGate.comparisonReason));
  }

  const insight = await getInsightContext();

  if (flowGate.previewMode === "full" && (!insight.meaningfulComparisonReady || !insight.comparisonPair)) {
    redirect(resolveFallbackRoute(insight.comparisonReason));
  }

  if (flowGate.previewMode === "partial") {
    const nextStep = resolvePartialNextStep(flowGate.comparisonReason);
    const partialSignals = flowGate.partialSignals;

    return (
      <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
        <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

        <div className="relative mx-auto max-w-5xl">
          <ProductNav />

          <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
                Leitura inicial
              </p>

              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
                Voce ja tem sinais reais para comecar
              </h1>

              <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
                Esta leitura ainda esta parcial. Ela confirma progresso real, mas ainda faltam sinais para comparar origens com mais seguranca.
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 text-left">
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">Evidencia</p>
                <p className="mt-3 text-sm leading-7 text-[#D5C4AB]/85">
                  {partialSignals.trackingLinksCount} origem(ns), {partialSignals.trackingSessionsCount} sessao(oes), {partialSignals.clickEventsCount} clique(s), {partialSignals.conversationsCount} conversa(s), {partialSignals.salesCount} venda(s) e {partialSignals.attributionResultsCount} atribuicao(oes) registrada(s).
                </p>
                <p className="mt-2 text-xs leading-6 text-white/55">
                  Ja existe movimento real no tenant: {partialSignals.originsWithCommercialSignalCount} origem(ns) com sinal comercial.
                </p>
              </div>

              <div className="rounded-2xl border border-[#6E5520]/70 bg-[linear-gradient(180deg,rgba(255,184,0,0.08),rgba(255,184,0,0.03))] p-5 text-left">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/90">O que falta agora</p>
                <p className="mt-3 text-sm leading-7 text-[#E8D8BF]/90">
                  Para abrir a leitura comparativa forte, ainda faltam sinais em mais de uma origem no mesmo tenant.
                </p>
              </div>
            </div>

            <div className="mt-10 flex flex-col items-center gap-3">
              <Link
                href={nextStep.href}
                className="inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:brightness-105"
              >
                {nextStep.label}
              </Link>

              <Link
                href="/dashboard/tracking-links"
                className="inline-flex min-h-12 items-center justify-center rounded-2xl px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
              >
                Ver minhas origens
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const comparisonPair = insight.comparisonPair;
  if (!comparisonPair) {
    redirect(resolveFallbackRoute(insight.comparisonReason));
  }

  const reviewSignal = buildSignalCopy({
    decision: comparisonPair.review,
    eyebrow: "O que pede revisão agora",
  });
  const bestSignal = buildSignalCopy({
    decision: comparisonPair.best,
    eyebrow: "O que mostra melhor sinal agora",
  });
  const extraDecision =
    insight.decisions.find(
      (decision) =>
        decision.id !== comparisonPair.review.id &&
        decision.id !== comparisonPair.best.id
    ) ?? null;

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-5xl">
        <ProductNav />

        <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              Sua primeira comparação
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              {insight.headline}
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
              {insight.summary}
            </p>

            <p className="mx-auto mt-4 max-w-2xl text-xs leading-6 text-[#D5C4AB]/62 sm:text-sm">
              {insight.trustNote}
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-[30px] border border-[#6E5520]/65 bg-[linear-gradient(180deg,rgba(28,28,28,0.96),rgba(18,18,18,0.96))] shadow-[0_24px_80px_rgba(0,0,0,0.34)]">
            <div className="grid gap-px bg-white/10 sm:grid-cols-2">
              {[reviewSignal, bestSignal].map((signal) => {
                const styles = toneClasses(signal.tone);

                return (
                  <div
                    key={`${signal.eyebrow}-${signal.title}`}
                    className={`p-6 text-left ${styles.shell}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">
                          {signal.eyebrow}
                        </p>
                        <p className="mt-3 text-2xl font-semibold text-[#F7F3EE]">
                          {signal.title}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${styles.badge}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
                        {styles.badgeText}
                      </span>
                    </div>

                    <p className="mt-5 text-sm leading-6 text-[#D5C4AB]/82">{signal.summary}</p>

                    <p className="mt-4 text-xs leading-6 text-white/55">{signal.evidence}</p>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-white/10 px-6 py-6 text-center">
              <p className="text-2xl font-medium text-[#F7F3EE] sm:text-3xl">
                Você já viu a primeira comparação útil.
              </p>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#D5C4AB]/74">
                A partir daqui, a visão completa organiza suas origens, mostra o que merece atenção contínua e evita que a leitura fique solta na memória.
              </p>
            </div>
          </div>

          {extraDecision ? (
            <div className="mx-auto mt-6 max-w-3xl rounded-[24px] border border-white/10 bg-white/[0.03] p-5 text-left">
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">
                Ainda vale acompanhar
              </p>
              <p className="mt-2 text-lg font-semibold text-[#F7F3EE]">{extraDecision.title}</p>
              <p className="mt-3 text-sm leading-6 text-[#D5C4AB]/78">{extraDecision.reason}</p>
            </div>
          ) : null}

          <div className="mt-10 flex flex-col items-center gap-3">
            <Link
              href="/paywall"
              className="inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:brightness-105"
            >
              Abrir visão completa
            </Link>

            <Link
              href="/dashboard/tracking-links"
              className="inline-flex min-h-12 items-center justify-center rounded-2xl px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
            >
              Voltar para meus links
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
