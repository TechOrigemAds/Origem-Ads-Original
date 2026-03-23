import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  table: DashboardViewModel["table"];
};

function formatCurrency(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

export default function DecisionTable({ table }: Props) {
  const { rows } = table;
  const labels = dashboardCopy.sections.table;

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-400">
        {labels.emptyLabel}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/60">
      <table className="min-w-full text-sm text-zinc-100">
        <thead>
          <tr className="bg-slate-900/90">
            <th className="p-3 text-left">{labels.headers.ad}</th>
            <th className="p-3 text-left">{labels.headers.campaign}</th>
            <th className="p-3 text-right">{labels.headers.spend}</th>
            <th className="p-3 text-right">{labels.headers.revenue}</th>
            <th className="p-3 text-right">{labels.headers.profit}</th>
            <th className="p-3 text-right">{labels.headers.result}</th>
            <th className="p-3 text-center">{labels.headers.action}</th>
            <th className="p-3 text-left">{labels.headers.reason}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.ad_id}
              className="border-b border-slate-800/80 hover:bg-slate-900/70"
            >
              <td className="p-3 font-medium">#{row.ad_id.slice(0, 8)}</td>
              <td className="p-3">{row.campaign_id || "-"}</td>
              <td className="p-3 text-right">{formatCurrency(row.spend)}</td>
              <td className="p-3 text-right">{formatCurrency(row.revenue)}</td>
              <td className="p-3 text-right">{formatCurrency(row.profit)}</td>
              <td className="p-3 text-right">
                {row.returnSignal.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </td>
              <td className="p-3 text-center font-bold">
                {dashboardCopy.decisionLabels[
                  row.decision as keyof typeof dashboardCopy.decisionLabels
                ] || "-"}
              </td>
              <td className="p-3">{row.reason || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
