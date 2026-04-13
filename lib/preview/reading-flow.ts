import {
  getInsightContext,
  type InsightDecision,
} from "@/lib/onboarding/insight-context";
import type {
  PartialBlockReason,
  PartialPreviewSignals,
  PreviewMode,
} from "@/lib/preview/preview-eligibility";

export type ReadingSignalTone = "good" | "review" | "neutral";

export type ReadingSignal = {
  eyebrow: string;
  title: string;
  summary: string;
  tone: ReadingSignalTone;
};

export type ReadingContext = {
  source: "dashboard" | "ad_signals" | "heuristic";
  headline: string;
  supportText: string;
  trustNote: string;
  signals: ReadingSignal[];
};

export type LoadReadingContextParams = {
  previewMode?: PreviewMode;
  partialSignals?: PartialPreviewSignals | null;
  partialBlockReason?: PartialBlockReason;
};

function shortId(value: string | null): string {
  if (!value) return "";
  return value.slice(0, 8);
}

function normalizeDecisionTitle(decision: InsightDecision): string {
  if (decision.adId) {
    return `Anúncio ${shortId(decision.adId)}`;
  }

  return decision.title;
}

function deriveEyebrow(decision: InsightDecision, index: number): string {
  if (decision.decisionCode === "SCALE") {
    return index === 0 ? "Melhor começo até agora" : "Também mostra bom sinal";
  }

  if (decision.decisionCode === "PAUSE" || decision.decisionCode === "ADJUST") {
    return "Pede revisão";
  }

  return index === 0 ? "Leitura inicial" : "Próximo sinal";
}

function deriveSignalTone(decision: InsightDecision): ReadingSignalTone {
  if (decision.decisionCode === "SCALE") return "good";
  if (decision.decisionCode === "PAUSE" || decision.decisionCode === "ADJUST") {
    return "review";
  }
  return "neutral";
}

function deriveSignalSummary(decision: InsightDecision): string {
  if (decision.decisionCode === "SCALE") {
    return "Já mostra força suficiente para seguir com mais confiança.";
  }

  if (decision.decisionCode === "PAUSE") {
    return "Já entra na fila do que cortar primeiro.";
  }

  if (decision.decisionCode === "ADJUST") {
    return "Pede revisão antes de receber mais verba.";
  }

  return "Ainda precisa de mais contexto antes da próxima decisão.";
}

function deriveHeadline(signalCount: number): string {
  if (signalCount >= 2) return "Já apareceu uma diferença real";
  if (signalCount === 1) return "Sua leitura já começou";
  return "Sua primeira leitura já está pronta";
}

function deriveSupportText(signalCount: number): string {
  if (signalCount >= 2) {
    return "Um anúncio já começou melhor do que o outro.";
  }

  if (signalCount === 1) {
    return "Um primeiro sinal já começou a aparecer.";
  }

  return "Sua leitura começa quando o primeiro sinal real aparece.";
}

function buildPartialReadingContext(params: {
  partialSignals: PartialPreviewSignals;
  partialBlockReason?: PartialBlockReason;
}): ReadingContext {
  const { partialSignals, partialBlockReason } = params;

  const hasCommercialSignal =
    partialSignals.salesCount > 0 ||
    partialSignals.attributionResultsCount > 0 ||
    partialSignals.originsWithCommercialSignalCount > 0;

  const hasConversationSignal = partialSignals.conversationsCount > 0;
  const firstSignalCount =
    partialSignals.salesCount ||
    partialSignals.conversationsCount ||
    partialSignals.clickEventsCount ||
    partialSignals.trackingSessionsCount;

  const headline = hasCommercialSignal
    ? "Você já tem sinais comerciais reais"
    : hasConversationSignal
      ? "Você já tem conversas entrando"
      : "Sua leitura já começou";

  const supportText = hasCommercialSignal
    ? "Já existe base para uma leitura inicial honesta, mesmo sem comparação forte."
    : "Seu esforço já começou a gerar sinal real no produto.";

  const trustNote = `${partialSignals.trackingLinksCount} origem(ns) · ${partialSignals.trackingSessionsCount} sessão(ões) · ${partialSignals.clickEventsCount} clique(s) · ${partialSignals.conversationsCount} conversa(s) · ${partialSignals.salesCount} venda(s)`;

  const nextStepTitle =
    partialSignals.trackingLinksCount < 2
      ? "Criar mais uma origem"
      : partialBlockReason === "no_initial_signals"
        ? "Colocar suas origens em uso"
        : "Continuar alimentando suas origens";

  const nextStepSummary =
    partialSignals.trackingLinksCount < 2
      ? "A leitura forte aparece melhor quando mais de uma origem começa a gerar sinal comparável."
      : "Mais densidade de sinal transforma leitura parcial em comparação real.";

  return {
    source: "ad_signals",
    headline,
    supportText,
    trustNote,
    signals: [
      {
        eyebrow: "Sinal real detectado",
        title: hasCommercialSignal
          ? `${partialSignals.salesCount || partialSignals.attributionResultsCount} sinal(is) comercial(is) registrado(s)`
          : hasConversationSignal
            ? `${partialSignals.conversationsCount} conversa(s) registrada(s)`
            : `${firstSignalCount} sinal(is) inicial(is)`,
        summary:
          "Você já saiu do estado vazio. Agora o objetivo é ganhar densidade para comparar melhor.",
        tone: hasCommercialSignal || hasConversationSignal ? "good" : "neutral",
      },
      {
        eyebrow: "Próximo passo",
        title: nextStepTitle,
        summary: nextStepSummary,
        tone: "neutral",
      },
    ],
  };
}

export async function loadReadingContext(
  params?: LoadReadingContextParams
): Promise<ReadingContext> {
  if (params?.previewMode === "partial" && params.partialSignals) {
    return buildPartialReadingContext({
      partialSignals: params.partialSignals,
      partialBlockReason: params.partialBlockReason,
    });
  }

  const context = await getInsightContext();
  const topDecisions = context.decisions.slice(0, 2);

  return {
    source: context.source,
    headline: deriveHeadline(topDecisions.length),
    supportText: deriveSupportText(topDecisions.length),
    trustNote: context.trustNote || "Baseado na sua leitura inicial.",
    signals: topDecisions.map((decision, index) => ({
      eyebrow: deriveEyebrow(decision, index),
      title: normalizeDecisionTitle(decision),
      summary: deriveSignalSummary(decision),
      tone: deriveSignalTone(decision),
    })),
  };
}