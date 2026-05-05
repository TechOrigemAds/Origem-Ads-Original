import RadarPanel from "@/components/radar/RadarPanel";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type RadarZoneKey =
  | "money_leak"
  | "losing_money"
  | "keep_watching"
  | "scale_opportunity";

type Props = {
  radar: DashboardViewModel["radar"];
  onSelect?: (zone: string | null) => void;
  density?: "default" | "compact";
};

export default function DecisionRadar({
  radar,
  onSelect,
  density = "default",
}: Props) {
  const { zones, selectedZone } = radar;
  const orderedZones: RadarZoneKey[] = [
    "money_leak",
    "losing_money",
    "keep_watching",
    "scale_opportunity",
  ];

  const zoneItems = orderedZones.map((zoneKey) => ({
    key: zoneKey,
    label:
      dashboardCopy.radarZoneLabels[
        zoneKey as keyof typeof dashboardCopy.radarZoneLabels
      ] ?? zoneKey,
    count: zones[zoneKey] ?? 0,
    actionLabel:
      dashboardCopy.decisionLabels[
        zoneKey === "money_leak"
          ? "PAUSE"
          : zoneKey === "losing_money"
            ? "ADJUST"
            : zoneKey === "keep_watching"
              ? "OBSERVE"
              : "SCALE"
      ] ?? "",
  }));

  return (
    <RadarPanel
      eyebrow={dashboardCopy.sections.radar.eyebrow}
      title={dashboardCopy.sections.radar.title}
      hint={dashboardCopy.sections.radar.hint}
      zones={zoneItems}
      density={density}
      showShellHeader={density !== "compact"}
      selectedZone={selectedZone as RadarZoneKey | null}
      onSelectZone={onSelect as ((zone: RadarZoneKey | null) => void) | undefined}
      clearFilterLabel={dashboardCopy.sections.radar.clearFilterLabel}
    />
  );
}
