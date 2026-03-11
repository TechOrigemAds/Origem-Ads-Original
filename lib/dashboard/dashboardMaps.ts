import type { DashboardLocale } from "@/lib/dashboard/dashboardCopy";
import { getDashboardCopy } from "@/lib/dashboard/dashboardCopy";

export const ZONE_LABELS: Record<string, Record<DashboardLocale, string>> = {
  money_leak: {
    pt: "Gastando sem retorno",
    en: "Spending without return",
    es: "Gastando sin retorno",
  },
  losing_money: {
    pt: "Abaixo do esperado",
    en: "Underperforming",
    es: "Debajo de lo esperado",
  },
  keep_watching: {
    pt: "Em observação",
    en: "Keep watching",
    es: "En observación",
  },
  scale_opportunity: {
    pt: "Pronto para crescer",
    en: "Ready to scale",
    es: "Listo para escalar",
  },
};

export const ZONE_PRIORITY: string[] = [
  "money_leak",
  "losing_money",
  "scale_opportunity",
  "keep_watching",
];

export const DECISION_COLOR: Record<string, string> = {
  PAUSE: "text-rose-300 bg-rose-500/15",
  ADJUST: "text-amber-300 bg-amber-500/15",
  SCALE: "text-emerald-300 bg-emerald-500/15",
  OBSERVE: "text-zinc-300 bg-zinc-600/25",
};

export function decisionLabel(decision: string | null | undefined, locale: DashboardLocale = "pt"): string {
  const copy = getDashboardCopy(locale);
  const key = (decision ?? "").toUpperCase();
  return copy.decisions[key] ?? (key || "-");
}

export function confidenceLabel(value: number | null | undefined, locale: DashboardLocale = "pt"): string {
  const copy = getDashboardCopy(locale);
  const score = Number(value ?? 0);

  if (!Number.isFinite(score) || score <= 0) {
    return copy.confidence.unknown;
  }

  if (score >= 0.8) {
    return copy.confidence.high;
  }

  if (score >= 0.5) {
    return copy.confidence.medium;
  }

  return copy.confidence.low;
}

export function zoneLabel(zone: string | null | undefined, locale: DashboardLocale = "pt"): string {
  if (!zone) {
    return "-";
  }

  return ZONE_LABELS[zone]?.[locale] ?? zone;
}
