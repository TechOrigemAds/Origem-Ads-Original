import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  decisionBanner: DashboardViewModel["decisionBanner"];
};

export default function DecisionBanner({ decisionBanner }: Props) {
  const { primary, secondary, estimatedImpact } = decisionBanner;

  return (
    <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 text-white shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
            {dashboardCopy.banner.eyebrow}
          </p>
          <h2 className="mt-2 text-3xl font-semibold">
            {primary || dashboardCopy.banner.fallbackPrimary}
          </h2>
          {secondary ? (
            <p className="mt-2 max-w-3xl text-sm text-slate-300">{secondary}</p>
          ) : null}
        </div>

        {estimatedImpact !== null ? (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-200">
            {dashboardCopy.banner.impactLabel}
            <div className="mt-1 text-2xl text-white">
              R${" "}
              {Math.abs(estimatedImpact).toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
              })}
            </div>
          </div>
        ) : null}
      </div>

      {estimatedImpact !== null && estimatedImpact < 0 ? (
        <div className="mt-4 text-sm text-rose-300">
          {dashboardCopy.banner.impactDescription}
        </div>
      ) : null}
    </section>
  );
}
