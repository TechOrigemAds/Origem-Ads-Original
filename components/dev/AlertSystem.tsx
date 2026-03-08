type AlertSystemProps = {
  latencyP95Ms: number;
  errorRate: number;
};

export default function AlertSystem({ latencyP95Ms, errorRate }: AlertSystemProps) {
  const alerts: Array<{ id: string; text: string }> = [];

  if (latencyP95Ms > 1000) {
    alerts.push({
      id: "latency",
      text: `Critical latency: p95 at ${latencyP95Ms.toFixed(0)}ms (threshold 1000ms).`,
    });
  }

  if (errorRate > 2) {
    alerts.push({
      id: "error-rate",
      text: `Error rate high: ${errorRate.toFixed(2)}% (threshold 2%).`,
    });
  }

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">Alert System</h2>
      <div className="mt-4 space-y-3">
        {alerts.length === 0 ? (
          <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            All alert thresholds are inside mission-safe ranges.
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className="rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {alert.text}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
