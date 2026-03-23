import type { DatabaseMetricsData } from "@/components/dev/types";

type DatabaseMonitorProps = {
  data: DatabaseMetricsData;
};

export default function DatabaseMonitor({ data }: DatabaseMonitorProps) {
  const cards = [
    { label: "Queries/sec", value: data.queriesPerSecond.toFixed(2), unit: "qps" },
    { label: "Latency p95", value: data.latencyP95Ms.toFixed(0), unit: "ms" },
    { label: "Connections", value: data.connections.toFixed(0), unit: "" },
    { label: "Cache hit", value: data.cacheHitPercent.toFixed(1), unit: "%" },
  ];

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
        Database Metrics
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-4 shadow-[inset_0_0_20px_rgba(15,23,42,0.9)]"
          >
            <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{card.label}</p>
            <p className="mt-2 font-mono text-2xl text-cyan-200">
              {card.value}
              {card.unit ? <span className="ml-1 text-sm text-cyan-300/80">{card.unit}</span> : null}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
