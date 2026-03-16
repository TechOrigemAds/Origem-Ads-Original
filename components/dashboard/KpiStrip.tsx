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
      <div className="oa-panel-soft p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
          {labels.spend}
        </div>
        <div className="text-lg font-semibold text-[var(--oa-ink-strong)]">
          {formatCurrency(totalSpend)}
        </div>
      </div>
      <div className="oa-panel-soft p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
          {labels.revenue}
        </div>
        <div className="text-lg font-semibold text-[var(--oa-ink-strong)]">
          {formatCurrency(totalRevenue)}
        </div>
      </div>
      <div className="oa-panel-soft p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
          {labels.profit}
        </div>
        <div
          className={`text-lg font-semibold ${totalProfit >= 0 ? "text-[#166534]" : "text-[#9a3412]"}`}
        >
          {formatCurrency(totalProfit)}
        </div>
      </div>
      <div className="oa-panel-soft p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
          {labels.avgReturn}
        </div>
        <div className="text-lg font-semibold text-[var(--oa-ink-strong)]">
          {avgReturn.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </div>
      </div>
      <div className="oa-panel-soft p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
          {labels.totalAds}
        </div>
        <div className="text-lg font-semibold text-[var(--oa-ink-strong)]">{totalAds}</div>
      </div>
    </div>
  );
}
