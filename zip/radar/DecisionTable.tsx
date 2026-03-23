import { ProjectionItem, RadarItem } from "@/components/radar/types";

type DecisionTableProps = {
  radar: RadarItem[];
  projection: ProjectionItem[];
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

export default function DecisionTable({ radar, projection }: DecisionTableProps) {
  if (radar.length === 0) {
    return (
      <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
        <h2 className="text-lg font-semibold text-white">Decision Table</h2>
        <p className="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">
          Sem decisoes para exibir no momento.
        </p>
      </section>
    );
  }

  const projectionByAccount = new Map<string, ProjectionItem>();

  for (const item of projection) {
    const key = String(item.ad_account_id ?? "");

    if (key) {
      projectionByAccount.set(key, item);
    }
  }

  return (
    <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
      <h2 className="text-lg font-semibold text-white">Decision Table</h2>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-700 text-slate-400">
            <tr>
              <th className="py-3">Conta</th>
              <th className="py-3">ROI</th>
              <th className="py-3">Lucro 30d</th>
              <th className="py-3">Decisao</th>
              <th className="py-3">Proj. lucro 30d</th>
            </tr>
          </thead>

          <tbody>
            {radar.map((row, index) => {
              const roi = toNumber(row.roi_30d);
              const decision = (row.decision ?? decisionFromRoi(roi)).toUpperCase();
              const accountId = String(row.ad_account_id ?? "");
              const projectionRow = projectionByAccount.get(accountId);

              return (
                <tr key={`${accountId}-${index}`} className="border-b border-slate-700/70">
                  <td className="py-3">
                    <p className="font-medium text-slate-100">
                      {row.account_name ?? `Conta ${accountId.slice(0, 8)}`}
                    </p>
                    <p className="text-xs text-slate-400">{row.platform ?? "plataforma"}</p>
                  </td>
                  <td className="py-3 text-slate-200">{formatRatio(roi)}</td>
                  <td className="py-3 text-slate-200">{formatMoney(toNumber(row.profit_30d))}</td>
                  <td className="py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${decisionClass(decision)}`}>
                      {decision}
                    </span>
                  </td>
                  <td className="py-3 text-slate-200">
                    {formatMoney(toNumber(projectionRow?.projected_profit_30d))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
