const ZONE_LABELS: Record<string, string> = {
  money_leak: "Gastando sem retorno",
  losing_money: "Abaixo do esperado",
  keep_watching: "Em observacao",
  scale_opportunity: "Pronto para crescer",
};

const ZONE_COLORS: Record<string, string> = {
  money_leak: "border-rose-500/40 bg-rose-500/12 text-rose-100",
  losing_money: "border-amber-500/40 bg-amber-500/12 text-amber-100",
  keep_watching: "border-slate-500/40 bg-slate-500/12 text-slate-100",
  scale_opportunity: "border-emerald-500/40 bg-emerald-500/12 text-emerald-100",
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
    <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
      {Object.entries(zones).map(([zone, count]) => (
        <button
          key={zone}
          type="button"
          className={`flex min-h-[120px] flex-col justify-between rounded-2xl border p-4 text-left transition focus:outline-none ${ZONE_COLORS[zone]} ${selected === zone ? "ring-2 ring-white/70" : "hover:border-white/20"}`}
          onClick={() =>
            onSelect ? onSelect(zone === selected ? null : zone) : undefined
          }
        >
          <span className="text-xs uppercase tracking-[0.14em] text-white/70">
            {zone.replace(/_/g, " ")}
          </span>
          <div>
            <span className="text-3xl font-semibold text-white">{count}</span>
            <span className="mt-2 block text-sm text-white/80">
              {ZONE_LABELS[zone]}
            </span>
          </div>
        </button>
      ))}
      {onSelect ? (
        <button
          type="button"
          className="rounded-2xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm text-slate-300 hover:bg-slate-800"
          onClick={() => onSelect(null)}
        >
          Limpar filtro
        </button>
      ) : null}
    </div>
  );
}
