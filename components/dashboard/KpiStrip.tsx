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
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-slate-400">
          {labels.spend}
        </div>
        <div className="text-xl font-bold text-white">
          {formatCurrency(totalSpend)}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-slate-400">
          {labels.revenue}
        </div>
        <div className="text-xl font-bold text-white">
          {formatCurrency(totalRevenue)}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-slate-400">
          {labels.profit}
        </div>
        <div
          className={`text-xl font-bold ${totalProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
        >
          {formatCurrency(totalProfit)}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-slate-400">
          {labels.avgReturn}
        </div>
        <div className="text-xl font-bold text-white">
          {avgReturn.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-slate-400">
          {labels.totalAds}
        </div>
        <div className="text-xl font-bold text-white">{totalAds}</div>
      </div>
    </div>
  );
}
