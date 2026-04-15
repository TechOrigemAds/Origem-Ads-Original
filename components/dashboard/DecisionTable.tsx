import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  table: DashboardViewModel["table"];
};

function formatCurrency(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

function decisionTone(decision: string | null | undefined) {
  const normalized = String(decision ?? "").toUpperCase();

  if (normalized === "PAUSE" || normalized === "PARAR") {
    return {
      background: "var(--oa-red-soft)",
      color: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
      borderColor: "color-mix(in srgb, var(--oa-red) 28%, transparent 72%)",
    } as const;
  }

  if (normalized === "ADJUST" || normalized === "AJUSTAR") {
    return {
      background: "var(--oa-amber-soft)",
      color: "var(--oa-primary-light)",
      borderColor:
        "color-mix(in srgb, var(--oa-primary) 28%, transparent 72%)",
    } as const;
  }

  if (
    normalized === "SCALE" ||
    normalized === "ESCALAR" ||
    normalized === "OBSERVE" ||
    normalized === "OBSERVAR"
  ) {
    return {
      background: "color-mix(in srgb, var(--oa-green) 10%, transparent 90%)",
      color: "color-mix(in srgb, var(--oa-green) 72%, white 28%)",
      borderColor:
        "color-mix(in srgb, var(--oa-green) 24%, transparent 76%)",
    } as const;
  }

  return {
    background: "color-mix(in srgb, var(--oa-card-border) 20%, transparent 80%)",
    color: "var(--oa-text-secondary)",
    borderColor: "var(--oa-card-border)",
  } as const;
}

const wrapperStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 76%, transparent 24%)",
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--oa-card) 94%, black 6%) 0%, var(--oa-bg) 100%)",
} as const;

const headStyle = {
  background: "color-mix(in srgb, var(--oa-surface-low) 86%, black 14%)",
} as const;

export default function DecisionTable({ table }: Props) {
  const { rows } = table;
  const labels = dashboardCopy.sections.table;

  if (rows.length === 0) {
    return (
      <div
        className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm"
        style={{
          borderColor:
            "color-mix(in srgb, var(--oa-outline-variant) 64%, transparent 36%)",
          background: "color-mix(in srgb, var(--oa-card) 62%, transparent 38%)",
          color: "var(--oa-text-muted)",
        }}
      >
        {labels.emptyLabel}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border" style={wrapperStyle}>
      <table
        className="min-w-full text-sm"
        style={{ color: "var(--oa-text-primary)" }}
      >
        <thead>
          <tr style={headStyle}>
            <th
              className="p-3 text-left"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.ad}
            </th>
            <th
              className="p-3 text-left"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.campaign}
            </th>
            <th
              className="p-3 text-right"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.spend}
            </th>
            <th
              className="p-3 text-right"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.revenue}
            </th>
            <th
              className="p-3 text-right"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.profit}
            </th>
            <th
              className="p-3 text-right"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.result}
            </th>
            <th
              className="p-3 text-center"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.action}
            </th>
            <th
              className="p-3 text-left"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {labels.headers.reason}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const tone = decisionTone(row.decision);

            return (
              <tr
                key={row.ad_id}
                className="transition-colors"
                style={{
                  borderBottom:
                    "1px solid color-mix(in srgb, var(--oa-outline-variant) 50%, transparent 50%)",
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.background =
                    "color-mix(in srgb, var(--oa-amber-soft) 46%, transparent 54%)";
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.background = "transparent";
                }}
              >
                <td className="p-3 font-medium">#{row.ad_id.slice(0, 8)}</td>
                <td className="p-3" style={{ color: "var(--oa-text-secondary)" }}>
                  {row.campaign_id || "-"}
                </td>
                <td className="p-3 text-right">{formatCurrency(row.spend)}</td>
                <td className="p-3 text-right">{formatCurrency(row.revenue)}</td>
                <td className="p-3 text-right">{formatCurrency(row.profit)}</td>
                <td className="p-3 text-right">
                  {row.returnSignal.toLocaleString("pt-BR", {
                    minimumFractionDigits: 2,
                  })}
                </td>
                <td className="p-3 text-center">
                  <span
                    className="inline-flex rounded-full border px-2.5 py-1 text-xs font-bold"
                    style={{
                      background: tone.background,
                      color: tone.color,
                      borderColor: tone.borderColor,
                    }}
                  >
                    {dashboardCopy.decisionLabels[
                      row.decision as keyof typeof dashboardCopy.decisionLabels
                    ] || "-"}
                  </span>
                </td>
                <td className="p-3" style={{ color: "var(--oa-text-secondary)" }}>
                  {row.reason || "-"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}