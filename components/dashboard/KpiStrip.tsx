import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  kpis: DashboardViewModel["kpis"];
};

function formatCurrency(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

export default function KpiStrip({ kpis }: Props) {
  const { totalSpend, totalRevenue, totalProfit, avgReturn, totalAds } = kpis;
  const labels = dashboardCopy.sections.kpis.labels;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          {labels.spend}
        </div>
        <div className="text-lg font-semibold text-white">
          {formatCurrency(totalSpend)}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          {labels.revenue}
        </div>
        <div className="text-lg font-semibold text-white">
          {formatCurrency(totalRevenue)}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          {labels.profit}
        </div>
        <div
          className={`text-lg font-semibold ${totalProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
        >
          {formatCurrency(totalProfit)}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          {labels.avgReturn}
        </div>
        <div className="text-lg font-semibold text-white">
          {avgReturn.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          {labels.totalAds}
        </div>
        <div className="text-lg font-semibold text-white">{totalAds}</div>
      </div>
    </div>
  );
}
