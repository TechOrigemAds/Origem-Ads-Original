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
      label: "Criar novo link",
    };
  }

  if (
    partialBlockReason === "no_initial_signals" ||
    comparisonReason === "no_review_signal" ||
    comparisonReason === "no_growth_signal"
  ) {
    return {
      href: "/dashboard/tracking-links",
      label: "Colocar meus links em uso",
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

  if (nextStep.href === "/dashboard/tracking-links/new") {
    return {
      primaryHref: "/paywall",
      primaryLabel: "Abrir leitura completa agora",
      secondaryHref: nextStep.href,
      secondaryLabel: nextStep.label,
      helper:
        "Você já saiu do zero. A visão completa agora é o passo mais valioso; criar mais links continua sendo útil para fortalecer a leitura depois.",
    };
  }

  return {
    primaryHref: "/paywall",
    primaryLabel: "Abrir leitura completa agora",
    secondaryHref: nextStep.href,
    secondaryLabel: nextStep.label,
    helper:
      "Você já tem sinal real. A visão completa é o próximo passo principal; continuar alimentando seus links ajuda a aprofundar a leitura ao longo do tempo.",
  };
}

function buildPartialHero(signals: PartialSignals) {
  if (signals.salesCount > 0) {
    return {
      headline: "Sua conta já começou a mostrar resultado",
      summary:
        "Já existe venda registrada na sua conta. Agora falta força em mais de um link para a leitura comparativa ficar mais firme.",
    };
  }

  if (signals.conversationsCount > 0) {
    return {
      headline: "Sua conta já começou a puxar conversa",
      summary:
        "Os sinais já saíram do zero. Agora falta contraste entre mais de um link para mostrar, com mais clareza, o que merece crescer e o que pede revisão.",
    };
  }

  return {
    headline: "Sua conta já começou a mostrar movimento real",
    summary:
      "Os primeiros sinais já chegaram. O próximo passo é dar força a mais de um link para a leitura deixar de mostrar só movimento e começar a mostrar direção.",
  };
}

function buildPartialCards(params: {
  signals: PartialSignals;
  nextStepLabel: string;
}): StoryCard[] {
  const { signals, nextStepLabel } = params;

  const firstCard = (() => {
    if (signals.salesCount > 0) {
      return {
        eyebrow: "Veja o que já começou a aparecer",
        title: `${formatCountChunk(signals.salesCount, "venda", "vendas")} já apareceram na sua conta`,
        body:
          "Isso mostra que seus links já começaram a sair do zero e a registrar resultado real na operação.",
        proof: `${formatCountChunk(signals.trackingLinksCount, "link", "links")} • ${formatCountChunk(signals.conversationsCount, "conversa", "conversas")}`,
        tone: "good" as const,
      };
    }

    if (signals.conversationsCount > 0) {
      return {
        eyebrow: "Veja o que já começou a aparecer",
        title: `${formatCountChunk(signals.conversationsCount, "conversa", "conversas")} já começaram a chegar`,
        body:
          "A leitura já consegue ver resposta real da sua conta, em vez de só clique ou tráfego solto.",
        proof: `${formatCountChunk(signals.trackingLinksCount, "link", "links")} • ${formatCountChunk(signals.clickEventsCount, "clique", "cliques")}`,
        tone: "good" as const,
      };
    }

    return {
      eyebrow: "Veja o que já começou a aparecer",
      title: `${formatCountChunk(signals.clickEventsCount, "clique", "cliques")} já começaram a chegar`,
      body:
        "Os primeiros sinais já entraram na conta. Agora falta transformar esse começo em contraste entre mais de um link.",
      proof: `${formatCountChunk(signals.trackingSessionsCount, "sessão", "sessões")} • ${formatCountChunk(signals.trackingLinksCount, "link", "links")}`,
      tone: "observe" as const,
    };
  })();

  const secondCard = {
    eyebrow: "Descubra onde ainda falta força",
    title:
      signals.originsWithCommercialSignalCount > 1
        ? "Os sinais já começaram, mas ainda não formam comparação suficiente"
        : "Ainda falta contraste entre mais de um link",
    body:
      signals.originsWithCommercialSignalCount > 0
        ? "Já existe sinal comercial na sua conta, mas ainda não em volume suficiente para liberar uma leitura comparativa mais firme."
        : "O sistema já saiu do escuro, mas ainda não há força suficiente em mais de um link para separar com clareza o que cresce e o que perde força.",
    proof: `${formatCountChunk(
      signals.originsWithCommercialSignalCount,
      "link com sinal comercial",
      "links com sinal comercial"
    )}`,
    tone: "review" as const,
  };

  const thirdCard = {
    eyebrow: "Saiba o próximo passo",
    title: nextStepLabel,
    body:
      "Você pode continuar alimentando seus links, mas a visão completa já é o próximo passo principal para transformar os sinais atuais em leitura mais clara.",
    proof:
      signals.attributionResultsCount > 0
        ? `${formatCountChunk(
            signals.attributionResultsCount,
            "leitura confirmada",
            "leituras confirmadas"
          )}`
        : "A visão completa ajuda a interpretar melhor o que sua conta já começou a mostrar.",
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
    <div className="mt-10 grid gap-4 lg:grid-cols-3">
      {cards.map((card) => {
        const tone = cardToneClasses(card.tone);

        return (
          <article
            key={`${card.eyebrow}-${card.title}`}
            className={`rounded-[24px] border p-6 ${tone.shell}`}
          >
            <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${tone.eyebrow}`}>
              {card.eyebrow}
            </p>

            <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#F7F3EE]">
              {card.title}
            </h2>

            <p className="mt-4 text-sm leading-7 text-[#D5C4AB]/82">
              {card.body}
            </p>

            <p className={`mt-6 text-sm font-medium ${tone.proof}`}>{card.proof}</p>
          </article>
        );
      })}
    </div>
  );
}

function MiniProof({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <div className="mt-8 rounded-[24px] border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D5C4AB]/64">
        O que a leitura já mostra
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <div key={item.label} className="rounded-[18px] border border-white/8 bg-black/10 p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/55">{item.label}</p>
            <p className="mt-2 text-sm font-medium leading-6 text-[#F7F3EE]">{item.value}</p>
          </div>
        ))}
      </div>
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
      <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />

        <div className="relative mx-auto max-w-6xl">
          <ProductNav />

          <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
                Primeira leitura
              </p>

              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
                {hero.headline}
              </h1>

              <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
                {hero.summary}
              </p>
            </div>

            <StoryCards cards={cards} />

            <MiniProof
              items={[
                {
                  label: "Links",
                  value: formatCountChunk(
                    flowGate.partialSignals.trackingLinksCount,
                    "link ativo",
                    "links ativos"
                  ),
                },
                {
                  label: "Sinal real",
                  value:
                    flowGate.partialSignals.salesCount > 0
                      ? formatCountChunk(flowGate.partialSignals.salesCount, "venda", "vendas")
                      : flowGate.partialSignals.conversationsCount > 0
                        ? formatCountChunk(
                            flowGate.partialSignals.conversationsCount,
                            "conversa",
                            "conversas"
                          )
                        : formatCountChunk(
                            flowGate.partialSignals.clickEventsCount,
                            "clique",
                            "cliques"
                          ),
                },
                {
                  label: "Próximo ganho",
                  value: "Leitura completa com mais contexto",
                },
              ]}
            />

            <div className="mt-10 flex flex-col items-center gap-3">
              <Link
                href={action.primaryHref}
                className="inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:brightness-105"
              >
                {action.primaryLabel}
              </Link>

              <p className="max-w-2xl text-center text-sm leading-6 text-[#D5C4AB]/72">
                {action.helper}
              </p>

              <Link
                href={action.secondaryHref}
                className="inline-flex min-h-12 w-full max-w-md items-center justify-center rounded-2xl border border-[#514532]/80 bg-[#171717] px-4 text-sm text-[#E5E2E1] transition hover:bg-[#222222]"
              >
                {action.secondaryLabel}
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
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />

      <div className="relative mx-auto max-w-6xl">
        <ProductNav />

        <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              Primeira leitura
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              Sua conta já começou a mostrar contraste
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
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

          <div className="mt-10 flex flex-col items-center gap-3">
            <Link
              href="/paywall"
              className="inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:brightness-105"
            >
              Abrir leitura completa
            </Link>

            <p className="max-w-2xl text-center text-sm leading-6 text-[#D5C4AB]/72">
              Você já viu o melhor sinal atual e o ponto que ainda pede revisão. A visão completa acompanha isso com mais contexto e continuidade.
            </p>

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