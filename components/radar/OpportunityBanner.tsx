import { InsightItem, ProjectionItem, RadarItem } from "@/components/radar/types";

type OpportunityBannerProps = {
  radar: RadarItem[];
  projection: ProjectionItem[];
  insights: InsightItem[];
};

function toNumber(value: number | null | undefined): number {
  return Number.isFinite(Number(value ?? 0)) ? Number(value ?? 0) : 0;
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCompact(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export default function OpportunityBanner({
  radar,
  projection,
  insights,
}: OpportunityBannerProps) {
  const totalProfit = radar.reduce((sum, row) => sum + toNumber(row.profit_30d), 0);
  const totalRevenue = radar.reduce((sum, row) => sum + toNumber(row.revenue_30d), 0);
  const projectedProfit = projection.reduce(
    (sum, row) => sum + toNumber(row.projected_profit_30d),
    0
  );
  const riskCount = radar.filter((row) => {
    const decision = String(row.decision ?? "").toUpperCase();
    const roi = toNumber(row.roi_30d);
    return decision === "PAUSE" || decision === "ADJUST" || roi < 1.8;
  }).length;

  const stats = [
    {
      label: "Lucro 30d",
      value: formatMoney(totalProfit),
      detail: totalProfit >= 0 ? "resultado atual" : "atenção imediata",
      tone: totalProfit >= 0 ? "text-emerald-300" : "text-rose-300",
    },
    {
      label: "Receita 30d",
      value: formatMoney(totalRevenue),
      detail: "sinais reais",
      tone: "text-white",
    },
    {
      label: "Projeção",
      value: formatMoney(projectedProfit),
      detail: "potencial próximo ciclo",
      tone: projectedProfit >= totalProfit ? "text-cyan-200" : "text-amber-300",
    },
    {
      label: "Insights",
      value: formatCompact(insights.length),
      detail: `${riskCount} conta(s) em atenção`,
      tone: riskCount > 0 ? "text-amber-300" : "text-cyan-200",
    },
  ];

  return (
    <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <article
          key={stat.label}
          className="rounded-[10px] border border-white/10 bg-white/[0.03] p-4"
        >
          <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">
            {stat.label}
          </p>
          <p className={`mt-2 text-2xl font-extrabold ${stat.tone}`}>{stat.value}</p>
          <p className="mt-1 text-xs text-slate-400">{stat.detail}</p>
        </article>
      ))}
    </section>
  );
}
