import type { DecisionEngineData } from "@/components/dev/types";

type DecisionEngineMonitorProps = {
  data: DecisionEngineData;
};

export default function DecisionEngineMonitor({ data }: DecisionEngineMonitorProps) {
  const total = data.scale + data.adjust + data.pause;
  const distribution = [
    { label: "Scale", value: data.scale, color: "bg-emerald-400", text: "text-emerald-300" },
    { label: "Adjust", value: data.adjust, color: "bg-yellow-400", text: "text-yellow-300" },
    { label: "Pause", value: data.pause, color: "bg-red-400", text: "text-red-300" },
  ];

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
        Decision Engine Status
      </h2>

      <div className="mt-4 space-y-3">
        {distribution.map((item) => {
          const percent = total === 0 ? 0 : (item.value / total) * 100;

          return (
            <div key={item.label} className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-300">{item.label}</span>
                <span className={`font-semibold ${item.text}`}>{item.value}</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-800">
                <div
                  className={`h-2 rounded-full ${item.color}`}
                  style={{ width: `${Math.min(100, percent)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
