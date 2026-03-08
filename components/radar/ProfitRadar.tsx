import { RadarItem } from "@/components/radar/types";

type ProfitRadarProps = {
  radar: RadarItem[];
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

function formatRatio(value: number): string {
  return `${value.toFixed(2)}x`;
}

function decisionFromRoi(roi: number): string {
  if (roi >= 3) {
    return "SCALE";
  }

  if (roi >= 1.8) {
    return "ADJUST";
  }

  return "PAUSE";
}

function decisionClass(decision: string): string {
  const normalized = decision.toUpperCase();

  if (normalized === "SCALE") {
    return "bg-emerald-500/20 text-emerald-300";
  }

  if (normalized === "ADJUST" || normalized === "MAINTAIN") {
    return "bg-amber-500/20 text-amber-300";
  }

  return "bg-red-500/20 text-red-300";
}

export default function ProfitRadar({ radar }: ProfitRadarProps) {
  if (radar.length === 0) {
    return (
      <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
        <h2 className="text-lg font-semibold text-white">Profit Radar</h2>
        <p className="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">
          Nenhuma conta encontrada no radar para este tenant.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
      <h2 className="text-lg font-semibold text-white">Profit Radar</h2>
      <p className="mt-1 text-sm text-slate-400">Top contas por lucro 30d</p>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {radar.slice(0, 6).map((row, index) => {
          const roi = toNumber(row.roi_30d);
          const decision = (row.decision ?? decisionFromRoi(roi)).toUpperCase();

          return (
            <article key={`${row.ad_account_id ?? "account"}-${index}`} className="rounded-lg border border-slate-700 bg-slate-900/70 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-100">
                    {row.account_name ?? `Conta ${String(row.ad_account_id ?? "").slice(0, 8)}`}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">{row.platform ?? "plataforma"}</p>
                </div>

                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${decisionClass(decision)}`}>
                  {decision}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <p className="text-slate-300">ROI: <span className="text-white">{formatRatio(roi)}</span></p>
                <p className="text-slate-300">Conv.: <span className="text-white">{toNumber(row.conversions_30d).toFixed(0)}</span></p>
                <p className="text-slate-300">Receita: <span className="text-white">{formatMoney(toNumber(row.revenue_30d))}</span></p>
                <p className="text-slate-300">Invest.: <span className="text-white">{formatMoney(toNumber(row.investment_30d))}</span></p>
              </div>

              <p className="mt-3 text-sm text-emerald-300">
                Lucro 30d: {formatMoney(toNumber(row.profit_30d))}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
