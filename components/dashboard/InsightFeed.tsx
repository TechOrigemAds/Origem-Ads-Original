import type { DashboardViewModel } from "@/lib/dashboard/view-model";

const ZONE_LABELS: Record<string, string> = {
  money_leak: "Gastando sem retorno",
  losing_money: "Abaixo do esperado",
  keep_watching: "Em observacao",
  scale_opportunity: "Pronto para crescer",
};

const DECISION_LABELS: Record<string, string> = {
  PAUSE: "Parar",
  ADJUST: "Ajustar",
  SCALE: "Aumentar",
  OBSERVE: "Observar",
};

type Props = {
  insights: DashboardViewModel["insights"];
};

export default function InsightFeed({ insights }: Props) {
  if (!insights.items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-400">
        Nenhuma recomendacao disponivel.
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {insights.items.map((insight, idx) => (
        <li
          key={insight.ad_id + idx}
          className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4"
        >
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2 py-1 text-xs text-zinc-300">
              {ZONE_LABELS[insight.radar_zone] || "-"}
            </span>
            <span className="rounded-full bg-slate-900 px-2 py-1 text-xs text-zinc-300">
              {DECISION_LABELS[insight.decision] || "-"}
            </span>
          </div>
          <div className="mt-3 text-sm font-medium text-zinc-100">
            {insight.reason}
          </div>
        </li>
      ))}
    </ul>
  );
}
