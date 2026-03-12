import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  kpis: DashboardViewModel["kpis"];
};

function formatCurrency(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

export default function KpiStrip({ kpis }: Props) {
  const { totalSpend, totalRevenue, totalProfit, avgRoas, totalAds } = kpis;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          Investido
        </div>
        <div className="text-lg font-semibold text-white">
          {formatCurrency(totalSpend)}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          Vendas
        </div>
        <div className="text-lg font-semibold text-white">
          {formatCurrency(totalRevenue)}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          Lucro
        </div>
        <div
          className={`text-lg font-semibold ${totalProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}
        >
          {formatCurrency(totalProfit)}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          ROAS medio
        </div>
        <div className="text-lg font-semibold text-white">
          {avgRoas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
        </div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-center">
        <div className="mb-1 text-xs uppercase tracking-[0.14em] text-zinc-400">
          Anuncios
        </div>
        <div className="text-lg font-semibold text-white">{totalAds}</div>
      </div>
    </div>
  );
}
