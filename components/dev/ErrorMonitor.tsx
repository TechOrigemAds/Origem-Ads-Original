import type { ErrorMonitorItem } from "@/components/dev/types";

type ErrorMonitorProps = {
  errors: ErrorMonitorItem[];
};

function getStatusColor(status: string) {
  if (status.includes("5") || status.toLowerCase().includes("timeout")) {
    return "text-red-300";
  }

  if (status.includes("429")) {
    return "text-amber-300";
  }

  return "text-slate-300";
}

function toCompactTimestamp(timestamp: string): string {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return timestamp;
  }
  return parsed.toISOString();
}

function buildExportRows(errors: ErrorMonitorItem[]) {
  return errors.map((error) => ({
    id: error.id,
    route: error.route,
    status: error.status,
    detail: error.detail,
    timestamp: toCompactTimestamp(error.timestamp),
  }));
}

function buildExportText(errors: ErrorMonitorItem[]): string {
  if (errors.length === 0) {
    return "No recent errors.";
  }

  return buildExportRows(errors)
    .map(
      (row, index) =>
        `${index + 1}. id=${row.id} | route=${row.route} | status=${row.status} | detail=${row.detail} | timestamp=${row.timestamp}`
    )
    .join("\n");
}

export default function ErrorMonitor({ errors }: ErrorMonitorProps) {
  const exportRows = buildExportRows(errors);
  const exportText = buildExportText(errors);
  const exportJson = JSON.stringify(exportRows, null, 2);
  const exportTextHref = `data:text/plain;charset=utf-8,${encodeURIComponent(exportText)}`;
  const exportJsonHref = `data:application/json;charset=utf-8,${encodeURIComponent(exportJson)}`;

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">Error Monitor</h2>
      <div className="mt-3 rounded-lg border border-cyan-400/25 bg-slate-900/60 p-3">
        <p className="text-[11px] uppercase tracking-[0.12em] text-cyan-200">Export Recent Errors</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a
            href={exportTextHref}
            download="recent-errors.txt"
            className="rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-cyan-200 hover:bg-cyan-500/20"
          >
            Download TXT
          </a>
          <a
            href={exportJsonHref}
            download="recent-errors.json"
            className="rounded-md border border-indigo-400/35 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-indigo-200 hover:bg-indigo-500/20"
          >
            Download JSON
          </a>
        </div>
        <textarea
          readOnly
          value={exportText}
          className="mt-2 min-h-[88px] w-full rounded-md border border-slate-700/70 bg-slate-950/70 p-2 font-mono text-[11px] text-slate-200"
        />
      </div>
      <div className="mt-4 space-y-3">
        {errors.length === 0 ? (
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            No critical errors detected in recent logs.
          </div>
        ) : (
          errors.map((error) => (
            <div
              key={error.id}
              className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-4 font-mono text-xs"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-slate-200">{error.route}</p>
                  <p className="mt-1 text-slate-400">{error.detail}</p>
                </div>
                <p className={`whitespace-nowrap font-semibold ${getStatusColor(error.status)}`}>
                  {error.status}
                </p>
              </div>
              <p className="mt-2 text-slate-500">
                {new Date(error.timestamp).toLocaleString("pt-BR", { hour12: false })}
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
