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

type StoryCard = {
  eyebrow: string;
  title: string;
  body: string;
  proof: string;
  tone: PreviewTone;
};

type PartialSignals = {
  trackingLinksCount: number;
  trackingSessionsCount: number;
  clickEventsCount: number;
  conversationsCount: number;
  salesCount: number;
  attributionResultsCount: number;
  originsWithCommercialSignalCount: number;
};

type PartialAction = {
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
  helper: string;
};

function cardToneClasses(tone: PreviewTone) {
  if (tone === "good") {
    return {
      shell: "border-emerald-400/20 bg-emerald-500/[0.06]",
      eyebrow: "text-emerald-200/90",
      proof: "text-emerald-100",
    };
  }

  if (tone === "review") {
    return {
      shell: "border-amber-300/20 bg-amber-400/[0.06]",
      eyebrow: "text-[#F7D77A]",
      proof: "text-[#F7E4B6]",
    };
  }

  return {
    shell: "border-white/10 bg-white/[0.03]",
    eyebrow: "text-white/58",
    proof: "text-[#F7F3EE]",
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

function pluralize(count: number, singular: string, plural: string) {
  return count === 1 ? singular : plural;
}

function formatCountChunk(count: number, singular: string, plural: string) {
  return `${count} ${pluralize(count, singular, plural)}`;
}

function resolvePartialNextStep(params: {
  comparisonReason: InsightComparisonReason | null;
  partialBlockReason:
    | "insufficient_tracking_links"
    | "no_initial_signals"
    | "unavailable"
    | null;
  partialSignals: PartialSignals;
}): {
  href: string;
  label: string;
} {
  const { comparisonReason, partialBlockReason, partialSignals } = params;

  if (
    partialBlockReason === "insufficient_tracking_links" ||
    comparisonReason === "insufficient_distinct_items" ||
    partialSignals.trackingLinksCount < 2
  ) {
    return {
      href: "/dashboard/tracking-links/new",
      label: "Criar outro link",
    };
  }

  if (
    partialBlockReason === "no_initial_signals" ||
    comparisonReason === "no_review_signal" ||
    comparisonReason === "no_growth_signal"
  ) {
    return {
      href: "/dashboard/tracking-links",
      label: "Ver meus links",
    };
  }

  return {
    href: "/dashboard/tracking-links",
    label: "Ver meus links",
  };
}

function resolvePartialAction(params: {
  comparisonReason: InsightComparisonReason | null;
  partialBlockReason:
    | "insufficient_tracking_links"
    | "no_initial_signals"
    | "unavailable"
    | null;
  partialSignals: PartialSignals;
}): PartialAction {
  const nextStep = resolvePartialNextStep(params);
  const { partialSignals } = params;

  const helper =
    partialSignals.attributionResultsCount > 0
      ? `${formatCountChunk(
          partialSignals.attributionResultsCount,
          "venda atribuída já entrou",
          "vendas atribuídas já entraram"
        )}. Destrave a leitura para acompanhar onde a força aparece.`
      : partialSignals.conversationsCount > 0
        ? `${formatCountChunk(
            partialSignals.conversationsCount,
            "conversa já entrou",
            "conversas já entraram"
          )}. A leitura completa ajuda você a não decidir no escuro.`
        : partialSignals.clickEventsCount > 0
          ? `${formatCountChunk(
              partialSignals.clickEventsCount,
              "clique já entrou",
              "cliques já entraram"
            )}. A leitura completa mostra quando houver força real.`
          : "A leitura completa acompanha seus sinais conforme eles entram.";

  return {
    primaryHref: "/paywall",
    primaryLabel: "Destravar minha leitura",
    secondaryHref: nextStep.href,
    secondaryLabel: nextStep.label,
    helper,
  };
}

function buildPartialHero(signals: PartialSignals) {
  if (signals.attributionResultsCount > 0) {
    return {
      headline: "Venda atribuída já apareceu",
      summary: "Agora acompanhe onde a força começa a aparecer.",
    };
  }

  if (signals.conversationsCount > 0) {
    return {
      headline: "Seu anúncio já virou conversa",
      summary: "Agora acompanhe quais sinais começam a ganhar força.",
    };
  }

  if (signals.clickEventsCount > 0) {
    return {
      headline: "Seu anúncio já chamou atenção",
      summary: "Agora acompanhe se esse movimento começa a virar venda.",
    };
  }

  return {
    headline: "Seu tracking já começou a captar movimento",
    summary: "Agora acompanhe quando houver sinal forte para decidir.",
  };
}

function buildPartialCards(params: {
  signals: PartialSignals;
  nextStepLabel: string;
}): StoryCard[] {
  const { signals } = params;

  const firstCard = (() => {
    if (signals.attributionResultsCount > 0) {
      return {
        eyebrow: "Sinal capturado",
        title: `${formatCountChunk(signals.attributionResultsCount, "venda atribuída", "vendas atribuídas")}`,
        body: "O tracking já ligou venda a sinal real.",
        proof: `${formatCountChunk(signals.trackingLinksCount, "link ativo", "links ativos")}`,
        tone: "good" as const,
      };
    }

    if (signals.conversationsCount > 0) {
      return {
        eyebrow: "Sinal capturado",
        title: `${formatCountChunk(signals.conversationsCount, "conversa rastreada", "conversas rastreadas")}`,
        body: "Seu anúncio já começou a puxar resposta.",
        proof: `${formatCountChunk(signals.trackingLinksCount, "link ativo", "links ativos")}`,
        tone: "good" as const,
      };
    }

    if (signals.clickEventsCount > 0) {
      return {
        eyebrow: "Sinal capturado",
        title: `${formatCountChunk(signals.clickEventsCount, "clique rastreado", "cliques rastreados")}`,
        body: "Seu anúncio já começou a gerar movimento.",
        proof: `${formatCountChunk(signals.trackingLinksCount, "link ativo", "links ativos")}`,
        tone: "observe" as const,
      };
    }

    return {
      eyebrow: "Sinal capturado",
      title: `${formatCountChunk(signals.trackingSessionsCount, "sessão capturada", "sessões capturadas")}`,
      body: "O tracking já começou a receber movimento.",
      proof: `${formatCountChunk(signals.trackingLinksCount, "link ativo", "links ativos")}`,
      tone: "observe" as const,
    };
  })();

  const secondCard = {
    eyebrow: "Risco",
    title: "Não decida no escuro",
    body:
      signals.originsWithCommercialSignalCount > 0
        ? "Já existe sinal, mas ainda falta força para decidir onde insistir."
        : "Clique sozinho ainda não mostra onde insistir.",
    proof:
      signals.originsWithCommercialSignalCount > 0
        ? `${formatCountChunk(
            signals.originsWithCommercialSignalCount,
            "origem com sinal",
            "origens com sinal"
          )}`
        : "Ainda sem origem forte",
    tone: "review" as const,
  };

  const thirdCard =
    signals.attributionResultsCount > 0
      ? {
          eyebrow: "Leitura bloqueada",
          title: "Veja qual origem já trouxe venda",
          body: "A leitura completa mostra onde a força apareceu e o que acompanhar agora.",
          proof: "Leitura bloqueada",
          tone: "observe" as const,
        }
      : signals.conversationsCount > 0
        ? {
            eyebrow: "Leitura bloqueada",
            title: "Veja quais conversas ganham força",
            body: "A leitura completa acompanha quando uma origem começa a se destacar.",
            proof: "Leitura bloqueada",
            tone: "observe" as const,
          }
        : signals.clickEventsCount > 0
          ? {
              eyebrow: "Leitura bloqueada",
              title: "Veja quando isso virar venda",
              body: "A leitura completa acompanha seus sinais até aparecer força real.",
              proof: "Leitura bloqueada",
              tone: "observe" as const,
            }
          : {
              eyebrow: "Leitura bloqueada",
              title: "Veja quando surgir força",
              body: "A leitura completa mostra a evolução quando seus links começarem a receber sinais.",
              proof: "Leitura bloqueada",
              tone: "observe" as const,
            };

  return [firstCard, secondCard, thirdCard];
}

function buildStoryCard(decision: InsightDecision, eyebrow: string): StoryCard {
  return {
    eyebrow,
    title: decision.title,
    body: decision.reason,
    proof: decision.evidence,
    tone: toPreviewTone(decision),
  };
}

function StoryCards({ cards }: { cards: StoryCard[] }) {
  return (
    <div className="mt-8 grid gap-3 lg:grid-cols-3">
      {cards.map((card) => {
        const tone = cardToneClasses(card.tone);

        return (
          <article
            key={`${card.eyebrow}-${card.title}`}
            className={`rounded-[22px] border p-5 ${tone.shell}`}
          >
            <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${tone.eyebrow}`}>
              {card.eyebrow}
            </p>

            <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#F7F3EE]">
              {card.title}
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#D5C4AB]/82">
              {card.body}
            </p>

            <p className={`mt-4 text-sm font-medium ${tone.proof}`}>{card.proof}</p>
          </article>
        );
      })}
    </div>
  );
}

function MiniProof({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2 rounded-[20px] border border-white/8 bg-white/[0.025] px-4 py-3">
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex rounded-full border border-white/8 bg-black/10 px-3 py-1.5 text-xs font-medium text-[#D5C4AB]/82"
        >
          <span className="text-[#8F8577]">{item.label}:&nbsp;</span>
          <span className="text-[#F7F3EE]">{item.value}</span>
        </span>
      ))}
    </div>
  );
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

  if (flowGate.previewMode === "partial") {
    const nextStep = resolvePartialNextStep({
      comparisonReason: flowGate.comparisonReason,
      partialBlockReason: flowGate.partialBlockReason,
      partialSignals: flowGate.partialSignals,
    });
    const hero = buildPartialHero(flowGate.partialSignals);
    const cards = buildPartialCards({
      signals: flowGate.partialSignals,
      nextStepLabel: nextStep.label,
    });
    const action = resolvePartialAction({
      comparisonReason: flowGate.comparisonReason,
      partialBlockReason: flowGate.partialBlockReason,
      partialSignals: flowGate.partialSignals,
    });

    return (
      <main className="min-h-screen bg-[#0D0D0D] px-4 py-6 text-[#F7F3EE] sm:px-6 lg:px-8">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />

        <div className="relative mx-auto max-w-6xl">
          <ProductNav />

          <section className="mt-4 rounded-[28px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-6 shadow-[0_22px_66px_rgba(0,0,0,0.30)] sm:p-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
                Primeira leitura
              </p>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-[42px] sm:leading-[1.05]">
                {hero.headline}
              </h1>

              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#D5C4AB]/82 sm:text-base">
                {hero.summary}
              </p>
            </div>

            <StoryCards cards={cards} />



            <div className="mt-8 flex flex-col items-center gap-3">
              <Link
                href={action.primaryHref}
                className="inline-flex min-h-12 w-full max-w-md items-center justify-center rounded-[14px] bg-[#FFB800] px-6 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
              >
                {action.primaryLabel}
              </Link>



              <Link
                href="/dashboard/tracking-links"
                className="inline-flex min-h-10 items-center justify-center rounded-[14px] px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
              >
                Voltar para meus links
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const insight = await getInsightContext();

  if (
    flowGate.previewMode === "full" &&
    (!insight.meaningfulComparisonReady || !insight.comparisonPair)
  ) {
    redirect(resolveFallbackRoute(insight.comparisonReason));
  }

  const comparisonPair = insight.comparisonPair;
  if (!comparisonPair) {
    redirect(resolveFallbackRoute(insight.comparisonReason));
  }

  const extraDecision =
    insight.decisions.find(
      (decision) =>
        decision.id !== comparisonPair.review.id &&
        decision.id !== comparisonPair.best.id
    ) ?? null;

  const cards: StoryCard[] = [
    buildStoryCard(comparisonPair.best, "Veja o que está trazendo clientes"),
    buildStoryCard(comparisonPair.review, "Descubra onde pode haver desperdício"),
    buildStoryCard(
      extraDecision ?? comparisonPair.review,
      "Saiba o que revisar primeiro"
    ),
  ];

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-6 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />

      <div className="relative mx-auto max-w-6xl">
        <ProductNav />

        <section className="mt-4 rounded-[28px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-6 shadow-[0_22px_66px_rgba(0,0,0,0.30)] sm:p-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              Primeira leitura
            </p>

            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F7F3EE] sm:text-[42px] sm:leading-[1.05]">
              Sua conta já começou a mostrar contraste
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#D5C4AB]/82 sm:text-base">
              {comparisonPair.best.title} já mostra o melhor sinal atual da sua conta. {comparisonPair.review.title} ainda pede revisão antes de crescer{extraDecision ? `. ${extraDecision.title} ajuda a indicar o próximo ponto a acompanhar.` : "."}
            </p>
          </div>

          <StoryCards cards={cards} />

          <MiniProof
            items={[
              {
                label: "Melhor sinal",
                value: comparisonPair.best.title,
              },
              {
                label: "Pede revisão",
                value: comparisonPair.review.title,
              },
              {
                label: "Próximo ponto",
                value: extraDecision?.title ?? "O restante aparece na leitura completa",
              },
            ]}
          />

          <div className="mt-8 flex flex-col items-center gap-3">
            <Link
              href="/paywall"
              className="inline-flex min-h-12 w-full max-w-md items-center justify-center rounded-[14px] bg-[#FFB800] px-6 text-sm font-semibold text-[#2A1A00] transition hover:brightness-105"
            >
              Destravar minha leitura
            </Link>



            <Link
              href="/dashboard/tracking-links"
              className="inline-flex min-h-10 items-center justify-center rounded-[14px] px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
            >
              Voltar para meus links
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
