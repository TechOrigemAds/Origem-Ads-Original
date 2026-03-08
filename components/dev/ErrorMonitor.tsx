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

export default function ErrorMonitor({ errors }: ErrorMonitorProps) {
  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">Error Monitor</h2>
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
