import React from "react";

const ZONE_LABELS: Record<string, string> = {
  money_leak: "Gastando sem retorno",
  losing_money: "Abaixo do esperado",
  keep_watching: "Em observação",
  scale_opportunity: "Pronto para crescer",
};

const ZONE_COLORS: Record<string, string> = {
  money_leak: "bg-rose-700",
  losing_money: "bg-yellow-700",
  keep_watching: "bg-zinc-700",
  scale_opportunity: "bg-green-700",
};

type Props = {
  zones: {
    money_leak: number;
    losing_money: number;
    keep_watching: number;
    scale_opportunity: number;
  };
  selected?: string | null;
  onSelect?: (zone: string | null) => void;
};

export default function DecisionRadar({ zones, selected, onSelect }: Props) {
  return (
    <div className="flex gap-4 mb-4">
      {Object.entries(zones).map(([zone, count]) => (
        <button
          key={zone}
          className={`flex-1 rounded-lg p-4 flex flex-col items-center transition border-2 focus:outline-none ${ZONE_COLORS[zone]} ${selected === zone ? "border-white" : "border-transparent"}`}
          onClick={() => (onSelect ? onSelect(zone === selected ? null : zone) : undefined)}
        >
          <span className="text-2xl font-bold">{count}</span>
          <span className="text-sm mt-1">{ZONE_LABELS[zone]}</span>
        </button>
      ))}
      {onSelect && (
        <button
          className="ml-2 px-3 py-2 rounded-lg bg-zinc-800 text-zinc-300 border border-zinc-700 hover:bg-zinc-700"
          onClick={() => onSelect(null)}
        >
          Limpar filtro
        </button>
      )}
    </div>
  );
}
