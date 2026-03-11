import { getDashboardCopy, type DashboardLocale } from "@/lib/dashboard/dashboardCopy";
import { formatCurrency, formatRoas } from "@/lib/dashboard/dashboardFormatters";

type Props = {
  totalSpend: number;
  totalRevenue: number;
  totalProfit: number;
  avgRoas: number;
  totalAds: number;
  locale?: DashboardLocale;
};

export default function KpiStrip({ totalSpend, totalRevenue, totalProfit, avgRoas, totalAds, locale = "pt" }: Props) {
  const copy = getDashboardCopy(locale);

  return (
    <div className="mb-4 flex gap-4">
      <div className="flex-1 rounded-lg bg-zinc-900 p-4 text-center">
        <div className="mb-1 text-xs text-zinc-400">{copy.kpis.invested}</div>
        <div className="text-lg font-bold">{formatCurrency(totalSpend, locale)}</div>
      </div>
      <div className="flex-1 rounded-lg bg-zinc-900 p-4 text-center">
        <div className="mb-1 text-xs text-zinc-400">{copy.kpis.sales}</div>
        <div className="text-lg font-bold">{formatCurrency(totalRevenue, locale)}</div>
      </div>
      <div className="flex-1 rounded-lg bg-zinc-900 p-4 text-center">
        <div className="mb-1 text-xs text-zinc-400">{copy.kpis.profit}</div>
        <div className="text-lg font-bold">{formatCurrency(totalProfit, locale)}</div>
      </div>
      <div className="flex-1 rounded-lg bg-zinc-900 p-4 text-center">
        <div className="mb-1 text-xs text-zinc-400">{copy.kpis.result}</div>
        <div className="text-lg font-bold">{formatRoas(avgRoas, locale)}</div>
      </div>
      <div className="flex-1 rounded-lg bg-zinc-900 p-4 text-center">
        <div className="mb-1 text-xs text-zinc-400">{copy.kpis.ads}</div>
        <div className="text-lg font-bold">{totalAds}</div>
      </div>
    </div>
  );
}
