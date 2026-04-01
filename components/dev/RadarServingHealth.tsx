import type { RadarServingHealthData } from "@/components/dev/types";

type RadarServingHealthProps = {
  data: RadarServingHealthData;
};

function statusClassName(status: RadarServingHealthData["status"]): string {
  if (status === "critical") return "border-red-400/40 bg-red-500/10 text-red-200";
  if (status === "warning") return "border-amber-400/40 bg-amber-500/10 text-amber-200";
  return "border-emerald-400/40 bg-emerald-500/10 text-emerald-200";
}

export default function RadarServingHealth({ data }: RadarServingHealthProps) {
  const cards = [
    { label: "Radar rows", value: data.radarRows },
    { label: "Dashboard rows", value: data.dashboardRows },
    { label: "Rows with decision", value: data.rowsWithDecision },
  ];

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
          Radar Serving Health
        </h2>
        <span className={`rounded-full border px-2.5 py-1 text-xs uppercase ${statusClassName(data.status)}`}>
          {data.status}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{card.label}</p>
            <p className="mt-2 font-mono text-2xl text-cyan-200">{card.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

