import Link from "next/link";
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
      borderColor: "color-mix(in srgb, var(--oa-primary) 28%, transparent 72%)",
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
      borderColor: "color-mix(in srgb, var(--oa-green) 24%, transparent 76%)",
    } as const;
  }

  return {
    background: "color-mix(in srgb, var(--oa-card-border) 20%, transparent 80%)",
    color: "var(--oa-text-secondary)",
    borderColor: "var(--oa-card-border)",
  } as const;
}

const wrapperStyle = {
  borderColor: "color-mix(in srgb, var(--oa-outline-variant) 76%, transparent 24%)",
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--oa-card) 94%, black 6%) 0%, var(--oa-bg) 100%)",
} as const;

const headStyle = {
  background: "color-mix(in srgb, var(--oa-surface-low) 86%, black 14%)",
} as const;

function resolveOriginName(row: DashboardViewModel["table"]["rows"][number]): string {
  const candidate = row as { origin_name?: unknown };
  return typeof candidate.origin_name === "string" ? candidate.origin_name.trim() : "";
}

function resolveShortId(value: string | null | undefined): string {
  const sanitized = String(value ?? "").trim();
  return sanitized ? sanitized.slice(0, 8) : "";
}

function resolveRowIds(row: DashboardViewModel["table"]["rows"][number]) {
  const originName = resolveOriginName(row);
  const trackingLinkId =
    typeof row.tracking_link_id === "string" ? row.tracking_link_id.trim() : "";
  const shortId =
    typeof row.origin_short_id === "string" && row.origin_short_id.trim()
      ? row.origin_short_id.trim()
      : resolveShortId(trackingLinkId);
  const hasOriginName = originName.length > 0;
  const label = hasOriginName
    ? originName
    : shortId
      ? `Origem #${shortId}`
      : "Origem sem identificação";
  return { originName, trackingLinkId, shortId, hasOriginName, label };
}

export default function DecisionTable({ table }: Props) {
  const { rows } = table;
  const labels = dashboardCopy.sections.table;

  if (rows.length === 0) {
    return (
      <div
        className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm"
        style={{
          borderColor: "color-mix(in srgb, var(--oa-outline-variant) 64%, transparent 36%)",
          background: "color-mix(in srgb, var(--oa-card) 62%, transparent 38%)",
          color: "var(--oa-text-muted)",
        }}
      >
        {labels.emptyLabel}
      </div>
    );
  }

  return (
    <>
      {/* Mobile: cards empilhados */}
      <div className="space-y-3 sm:hidden">
        {rows.map((row) => {
          const tone = decisionTone(row.decision);
          const { label, shortId, hasOriginName, trackingLinkId } = resolveRowIds(row);
          const decisionLabel =
            dashboardCopy.decisionLabels[
              row.decision as keyof typeof dashboardCopy.decisionLabels
            ] || "-";

          return (
            <div
              key={row.ad_id}
              className="rounded-2xl border p-4"
              style={{
                borderColor: "color-mix(in srgb, var(--oa-outline-variant) 60%, transparent 40%)",
                background:
                  "color-mix(in srgb, var(--oa-card) 90%, transparent 10%)",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className="inline-flex rounded-full border px-2.5 py-1 text-xs font-bold"
                  style={{
                    background: tone.background,
                    color: tone.color,
                    borderColor: tone.borderColor,
                  }}
                >
                  {decisionLabel}
                </span>

                {trackingLinkId ? (
                  <Link
                    href={`/dashboard/tracking-links/${trackingLinkId}`}
                    className="shrink-0 text-xs underline-offset-2 hover:underline"
                    style={{ color: "var(--oa-text-muted)" }}
                  >
                    Detalhes
                  </Link>
                ) : null}
              </div>

              <p
                className="mt-3 font-medium leading-snug"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {label}
              </p>
              {hasOriginName && shortId ? (
                <p className="mt-0.5 text-xs" style={{ color: "var(--oa-text-muted)" }}>
                  ID #{shortId}
                </p>
              ) : null}

              <div className="mt-3 flex items-center gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.12em]" style={{ color: "var(--oa-text-muted)" }}>
                    {labels.headers.profit}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold" style={{ color: "var(--oa-text-primary)" }}>
                    {formatCurrency(row.profit)}
                  </p>
                </div>
              </div>

              {row.reason ? (
                <p
                  className="mt-3 text-sm leading-5"
                  style={{ color: "var(--oa-text-secondary)" }}
                >
                  {row.reason}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Desktop: tabela */}
      <div className="hidden sm:block overflow-x-auto rounded-2xl border" style={wrapperStyle}>
        <table className="min-w-full text-sm" style={{ color: "var(--oa-text-primary)" }}>
          <thead>
            <tr style={headStyle}>
              <th className="p-3 text-left" style={{ color: "var(--oa-text-secondary)" }}>
                Origem
              </th>
              <th className="p-3 text-right" style={{ color: "var(--oa-text-secondary)" }}>
                {labels.headers.profit}
              </th>
              <th className="p-3 text-center" style={{ color: "var(--oa-text-secondary)" }}>
                {labels.headers.action}
              </th>
              <th className="p-3 text-left" style={{ color: "var(--oa-text-secondary)" }}>
                {labels.headers.reason}
              </th>
              <th className="p-3 text-center" style={{ color: "var(--oa-text-secondary)" }}>
                Detalhes
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const tone = decisionTone(row.decision);
              const { label, shortId, hasOriginName, trackingLinkId } = resolveRowIds(row);

              return (
                <tr
                  key={row.ad_id}
                  className="transition-colors"
                  style={{
                    borderBottom:
                      "1px solid color-mix(in srgb, var(--oa-outline-variant) 50%, transparent 50%)",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background =
                      "color-mix(in srgb, var(--oa-amber-soft) 46%, transparent 54%)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                  }}
                >
                  <td className="p-3 font-medium">
                    <p>{label}</p>
                    {hasOriginName && shortId ? (
                      <p className="mt-0.5 text-xs" style={{ color: "var(--oa-text-muted)" }}>
                        ID #{shortId}
                      </p>
                    ) : null}
                  </td>
                  <td className="p-3 text-right">{formatCurrency(row.profit)}</td>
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
                  <td className="p-3 text-center">
                    {trackingLinkId ? (
                      <Link
                        href={`/dashboard/tracking-links/${trackingLinkId}`}
                        className="inline-flex rounded-md border px-2 py-1 text-xs font-semibold"
                        style={{
                          borderColor:
                            "color-mix(in srgb, var(--oa-outline-variant) 56%, transparent 44%)",
                          color: "var(--oa-text-primary)",
                        }}
                      >
                        Detalhes
                      </Link>
                    ) : (
                      <span style={{ color: "var(--oa-text-muted)" }}>-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
