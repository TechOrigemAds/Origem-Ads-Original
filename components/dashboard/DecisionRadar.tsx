import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

const ZONE_COLORS: Record<string, string> = {
  money_leak: "border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] text-[#9a3412]",
  losing_money: "border-[rgba(217,119,6,0.18)] bg-[rgba(245,158,11,0.10)] text-[#92400e]",
  keep_watching: "border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] text-[var(--oa-ink)]",
  scale_opportunity: "border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] text-[#166534]",
};

type Props = {
  radar: DashboardViewModel["radar"];
  onSelect?: (zone: string | null) => void;
};

export default function DecisionRadar({ radar, onSelect }: Props) {
  const { zones, selectedZone } = radar;

  return (
    <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
      {Object.entries(zones).map(([zone, count]) => (
        <button
          key={zone}
          type="button"
          className={`flex min-h-[120px] flex-col justify-between rounded-2xl border p-4 text-left transition focus:outline-none ${ZONE_COLORS[zone]} ${selectedZone === zone ? "ring-2 ring-[var(--oa-accent)]" : "hover:border-[var(--oa-border-strong)]"}`}
          onClick={() =>
            onSelect ? onSelect(zone === selectedZone ? null : zone) : undefined
          }
        >
          <span className="text-xs uppercase tracking-[0.14em] opacity-70">
            {dashboardCopy.sections.radar.eyebrow}
          </span>
          <div>
            <span className="text-3xl font-semibold text-[var(--oa-ink-strong)]">{count}</span>
            <span className="mt-2 block text-sm opacity-85">
              {dashboardCopy.radarZoneLabels[
                zone as keyof typeof dashboardCopy.radarZoneLabels
              ]}
            </span>
          </div>
        </button>
      ))}
      {onSelect ? (
        <button
          type="button"
          className="oa-button-secondary rounded-2xl px-4 py-3 text-sm"
          onClick={() => onSelect(null)}
        >
          {dashboardCopy.sections.radar.clearFilterLabel}
        </button>
      ) : null}
    </div>
  );
}
