import { getDashboardCopy, type DashboardLocale } from "@/lib/dashboard/dashboardCopy";
import { formatCurrency } from "@/lib/dashboard/dashboardFormatters";

type Props = {
  primary: string;
  secondary: string;
  estimatedImpact: number | null;
  locale?: DashboardLocale;
};

export default function DecisionBanner({ primary, secondary, estimatedImpact, locale = "pt" }: Props) {
  const copy = getDashboardCopy(locale);

  return (
    <section className="mb-4 rounded-xl bg-gradient-to-r from-zinc-900 to-zinc-800 p-6 text-white shadow-lg">
      <h1 className="mb-1 text-2xl font-bold">{primary || copy.banner.allGood}</h1>
      {secondary ? <h2 className="mb-2 text-lg text-zinc-300">{secondary}</h2> : null}

      {estimatedImpact !== null && estimatedImpact < 0 ? (
        <div className="text-sm font-semibold text-rose-400">
          {copy.banner.estimatedLoss}: {formatCurrency(Math.abs(estimatedImpact), locale)}
        </div>
      ) : null}

      <p className="mt-2 text-xs text-zinc-400">{copy.banner.authority}</p>
    </section>
  );
}
