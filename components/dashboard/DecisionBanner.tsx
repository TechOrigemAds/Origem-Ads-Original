import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  decisionBanner: DashboardViewModel["decisionBanner"];
};

export default function DecisionBanner({ decisionBanner }: Props) {
  const { primary, secondary, estimatedImpact } = decisionBanner;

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

      {estimatedImpact !== null && estimatedImpact < 0 ? (
        <div className="mt-4 text-sm text-[#9a3412]">
          {dashboardCopy.banner.impactDescription}
        </div>
      ) : null}
    </section>
  );
}
