import type { SystemVitalsData } from "@/components/dev/types";

type SystemVitalsProps = {
  data: SystemVitalsData;
};

function numberFormatter(value: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export default function SystemVitals({ data }: SystemVitalsProps) {
  const cards = [
    {
      label: "Requests/sec",
      value: numberFormatter(data.requestsPerSecond),
      color: "text-cyan-300",
    },
    {
      label: "Active Users",
      value: numberFormatter(data.activeUsers),
      color: "text-indigo-300",
    },
    {
      label: "Decisions/min",
      value: numberFormatter(data.decisionsPerMinute),
      color: "text-emerald-300",
    },
    {
      label: "Error Rate",
      value: `${numberFormatter(data.errorRate)}%`,
      color: data.errorRate > 2 ? "text-red-300" : "text-amber-300",
    },
  ];

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_30px_rgba(14,165,233,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">System Vitals</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-4 shadow-[inset_0_0_25px_rgba(15,23,42,0.85)]"
          >
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{card.label}</p>
            <p className={`mt-3 text-2xl font-semibold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
