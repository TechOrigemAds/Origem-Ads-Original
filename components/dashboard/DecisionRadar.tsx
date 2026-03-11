import { getDashboardCopy, type DashboardLocale } from "@/lib/dashboard/dashboardCopy";
import { zoneLabel } from "@/lib/dashboard/dashboardMaps";

type Props = {
  zones: {
    money_leak: number;
    losing_money: number;
    keep_watching: number;
    scale_opportunity: number;
  };
  selected?: string | null;
  onSelect?: (zone: string | null) => void;
  locale?: DashboardLocale;
};

const ZONE_COLORS: Record<string, string> = {
  money_leak: "bg-rose-700",
  losing_money: "bg-yellow-700",
  keep_watching: "bg-zinc-700",
  scale_opportunity: "bg-green-700",
};

export default function DecisionRadar({ zones, selected, onSelect, locale = "pt" }: Props) {
  const copy = getDashboardCopy(locale);

  return (
    <div className="mb-4 flex gap-4">
      {Object.entries(zones).map(([zone, count]) => (
        <button
          key={zone}
          className={`flex flex-1 flex-col items-center rounded-lg border-2 p-4 transition focus:outline-none ${ZONE_COLORS[zone]} ${selected === zone ? "border-white" : "border-transparent"}`}
          onClick={() => (onSelect ? onSelect(zone === selected ? null : zone) : undefined)}
        >
          <span className="text-2xl font-bold">{count}</span>
          <span className="mt-1 text-sm">{zoneLabel(zone, locale)}</span>
        </button>
      ))}
      {onSelect ? (
        <button
          className="ml-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-zinc-300 hover:bg-zinc-700"
          onClick={() => onSelect(null)}
        >
          {copy.radar.clearFilter}
        </button>
      ) : null}
    </div>
  );
}
