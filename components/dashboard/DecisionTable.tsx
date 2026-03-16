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
      <div className="rounded-2xl border border-dashed border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] px-4 py-8 text-center text-sm text-[var(--oa-muted)]">
        {labels.emptyLabel}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface)]">
      <table className="min-w-full text-sm text-[var(--oa-ink)]">
        <thead>
          <tr className="bg-[var(--oa-surface-muted)] text-[var(--oa-muted)]">
            <th className="p-3 text-left font-medium">{labels.headers.ad}</th>
            <th className="p-3 text-left font-medium">{labels.headers.campaign}</th>
            <th className="p-3 text-right font-medium">{labels.headers.spend}</th>
            <th className="p-3 text-right font-medium">{labels.headers.revenue}</th>
            <th className="p-3 text-right font-medium">{labels.headers.profit}</th>
            <th className="p-3 text-right font-medium">{labels.headers.result}</th>
            <th className="p-3 text-center font-medium">{labels.headers.action}</th>
            <th className="p-3 text-left font-medium">{labels.headers.reason}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.ad_id}
              className="border-b border-[var(--oa-border)] transition-colors hover:bg-[var(--oa-surface-muted)]"
            >
              <td className="p-3 font-medium text-[var(--oa-ink-strong)]">#{row.ad_id.slice(0, 8)}</td>
              <td className="p-3">{row.campaign_id || "-"}</td>
              <td className="p-3 text-right">{formatCurrency(row.spend)}</td>
              <td className="p-3 text-right">{formatCurrency(row.revenue)}</td>
              <td className="p-3 text-right">{formatCurrency(row.profit)}</td>
              <td className="p-3 text-right">
                {row.returnSignal.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </td>
              <td className="p-3 text-center font-semibold text-[var(--oa-ink-strong)]">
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
