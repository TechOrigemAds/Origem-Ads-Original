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
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatRatio(value: number): string {
  return `${value.toFixed(2)}x`;
}

function decisionFromRoi(roi: number): string {
  if (roi >= 3) return "ESCALAR";
  if (roi >= 1.8) return "AJUSTAR";
  return "PAUSAR";
}

function badgeClass(decision: string): string {
  if (decision === "ESCALAR") return "bg-emerald-500/15 text-emerald-300";
  if (decision === "AJUSTAR") return "bg-amber-400/12 text-amber-300";
  return "bg-rose-500/12 text-rose-300";
}

export default function DecisionTable({ radar, projection }: DecisionTableProps) {
  if (radar.length === 0) {
    return (
      <section className="rounded-[14px] border border-white/10 bg-white/[0.03] p-6">
        <p className="text-sm text-slate-300">Sem decisões para exibir.</p>
      </section>
    );
  }

  const projectionByAccount = new Map<string, ProjectionItem>();
  for (const item of projection) {
    const key = String(item.ad_account_id ?? "");
    if (key) projectionByAccount.set(key, item);
  }

  return (
    <section className="rounded-[14px] border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-base font-extrabold text-white">Tabela de decisão</h2>
        <p className="mt-1 text-sm text-slate-400">Resumo rápido por conta.</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-white/10 text-[11px] uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="py-3 pr-4 font-semibold">Conta</th>
              <th className="py-3 pr-4 font-semibold">ROI</th>
              <th className="py-3 pr-4 font-semibold">Lucro</th>
              <th className="py-3 pr-4 font-semibold">Ação</th>
              <th className="py-3 font-semibold">Projeção</th>
            </tr>
          </thead>
          <tbody>
            {radar.map((row, index) => {
              const roi = toNumber(row.roi_30d);
              const normalized = String(row.decision ?? "").toUpperCase();
              const decision =
                normalized === "SCALE"
                  ? "ESCALAR"
                  : normalized === "ADJUST" || normalized === "MAINTAIN"
                    ? "AJUSTAR"
                    : normalized === "PAUSE"
                      ? "PAUSAR"
                      : decisionFromRoi(roi);
              const accountId = String(row.ad_account_id ?? "");
              const projectionRow = projectionByAccount.get(accountId);

              return (
                <tr key={`${accountId}-${index}`} className="border-b border-white/5 text-slate-300 last:border-0">
                  <td className="py-4 pr-4">
                    <p className="font-semibold text-white">
                      {row.account_name ?? `Conta ${accountId.slice(0, 8)}`}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{row.platform ?? "plataforma"}</p>
                  </td>
                  <td className="py-4 pr-4 font-medium text-white">{formatRatio(roi)}</td>
                  <td className="py-4 pr-4">{formatMoney(toNumber(row.profit_30d))}</td>
                  <td className="py-4 pr-4">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${badgeClass(decision)}`}>
                      {decision}
                    </span>
                  </td>
                  <td className="py-4 font-medium text-white">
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
