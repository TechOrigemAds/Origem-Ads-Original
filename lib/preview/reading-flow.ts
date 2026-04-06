import {
  getInsightContext,
  type InsightDecision,
} from "@/lib/onboarding/insight-context";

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

function deriveSignalTone(
  decision: InsightDecision
): ReadingSignalTone {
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

export async function loadReadingContext(): Promise<ReadingContext> {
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