import { InsightItem, ProjectionItem, RadarItem } from "@/components/radar/types";

type OpportunityBannerProps = {
  radar: RadarItem[];
  projection: ProjectionItem[];
  insights: InsightItem[];
  wastedTotal?: number;
};

function toNumber(value: number | null | undefined): number {
  return Number.isFinite(Number(value ?? 0)) ? Number(value ?? 0) : 0;
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export default function OpportunityBanner({
  radar,
  projection,
  insights,
  wastedTotal = 0,
}: OpportunityBannerProps) {
  const totalProfit = radar.reduce((sum, row) => sum + toNumber(row.profit_30d), 0);
  const bestRadar = [...radar].sort(
    (left, right) => toNumber(right.profit_30d) - toNumber(left.profit_30d)
  )[0];
  const bestProjection = [...projection].sort(
    (left, right) =>
      toNumber(right.projected_profit_30d) - toNumber(left.projected_profit_30d)
  )[0];

  return (
    <section className="rounded-xl border border-blue-400/20 bg-blue-500/10 p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-blue-200">Primeiro valor</p>
          <h2 className="mt-1 text-2xl font-bold text-white">Radar de lucro por conta</h2>
          <p className="mt-2 text-sm text-slate-300">
            Lucro total 30d: <span className="font-semibold text-emerald-300">{formatMoney(totalProfit)}</span>
            {" "}
            · Vazamento detectado: <span className="font-semibold text-rose-300">{formatMoney(toNumber(wastedTotal))}</span>
            {" "}
            · Insights ativos: <span className="font-semibold text-blue-200">{insights.length}</span>
          </p>
        </div>

        <div className="rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-3 text-sm">
          <p className="text-slate-400">Melhor oportunidade agora</p>
          <p className="mt-1 font-semibold text-slate-100">
            {bestProjection?.account_name ?? bestRadar?.account_name ?? "Sem dados"}
          </p>
          <p className="text-slate-300">
            {bestProjection
              ? `Proj. lucro 30d ${formatMoney(toNumber(bestProjection.projected_profit_30d))}`
              : bestRadar
                ? `Lucro 30d ${formatMoney(toNumber(bestRadar.profit_30d))}`
                : "Aguardando dados"}
          </p>
        </div>
      </div>
    </section>
  );
}
