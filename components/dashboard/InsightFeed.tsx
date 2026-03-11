import React from "react";

type Insight = {
  ad_id: string;
  radar_zone: string;
  decision: string;
  reason: string;
};

const ZONE_LABELS: Record<string, string> = {
  money_leak: "Gastando sem retorno",
  losing_money: "Abaixo do esperado",
  keep_watching: "Em observação",
  scale_opportunity: "Pronto para crescer",
};

const DECISION_LABELS: Record<string, string> = {
  PAUSE: "Parar",
  ADJUST: "Ajustar",
  SCALE: "Aumentar",
  OBSERVE: "Observar",
};

export default function InsightFeed({ insights }: { insights: Insight[] }) {
  if (!insights.length) {
    return <div className="text-zinc-400 text-center py-8">Nenhuma recomendação disponível.</div>;
  }
  return (
    <ul className="space-y-3 mt-6">
      {insights.map((insight, idx) => (
        <li key={insight.ad_id + idx} className="bg-zinc-900 rounded-lg p-4 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-xs px-2 py-1 rounded bg-zinc-800 text-zinc-300">
              {ZONE_LABELS[insight.radar_zone] || "-"}
            </span>
            <span className="text-xs px-2 py-1 rounded bg-zinc-800 text-zinc-300">
              {DECISION_LABELS[insight.decision] || "-"}
            </span>
          </div>
          <div className="text-zinc-100 text-sm font-medium mt-1">
            {insight.reason}
          </div>
        </li>
      ))}
    </ul>
  );
}
