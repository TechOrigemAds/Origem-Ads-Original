import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  decisionBanner: DashboardViewModel["decisionBanner"];
};

function getConfidenceTone(level: DashboardViewModel["decisionBanner"]["confidence"]["level"]) {
  if (level === "reinforced") {
    return "border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] text-[#166534]";
  }

  if (level === "attributed") {
    return "border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] text-[var(--oa-accent-strong)]";
  }

  if (level === "connected") {
    return "border-[var(--oa-border)] bg-[var(--oa-surface-muted)] text-[var(--oa-ink)]";
  }

  return "border-[var(--oa-border)] bg-white/80 text-[var(--oa-ink)]";
}

export default function DecisionBanner({ decisionBanner }: Props) {
  const { primary, secondary, estimatedImpact, confidence } = decisionBanner;

  return (
    <section className="oa-panel mb-6 px-6 py-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="oa-eyebrow">{dashboardCopy.banner.eyebrow}</p>
          <h2 className="mt-3 text-3xl font-semibold text-[var(--oa-ink-strong)]">
            {primary || dashboardCopy.banner.fallbackPrimary}
          </h2>
          {secondary ? (
            <p className="mt-2 max-w-3xl text-sm text-[var(--oa-muted)]">{secondary}</p>
          ) : null}
        </div>

        {estimatedImpact !== null ? (
          <div className="rounded-2xl border border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] px-4 py-3 text-sm font-semibold text-[#9a3412]">
            {dashboardCopy.banner.impactLabel}
            <div className="mt-1 text-2xl text-[var(--oa-ink-strong)]">
              R${" "}
              {Math.abs(estimatedImpact).toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
              })}
            </div>
          </div>
        ) : null}
      </div>

      <div className={`mt-4 rounded-2xl border px-4 py-4 ${getConfidenceTone(confidence.level)}`}>
        <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
          {dashboardCopy.banner.confidenceEyebrow}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-[var(--oa-ink-strong)]">{confidence.label}</span>
        </div>
        <p className="mt-2 text-sm">{confidence.reason}</p>
      </div>

      {estimatedImpact !== null && estimatedImpact < 0 ? (
        <div className="mt-4 text-sm text-[#9a3412]">
          {dashboardCopy.banner.impactDescription}
        </div>
      ) : null}
    </section>
  );
}
