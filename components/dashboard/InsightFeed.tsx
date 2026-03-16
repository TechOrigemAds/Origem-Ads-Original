import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  insights: DashboardViewModel["insights"];
};

export default function InsightFeed({ insights }: Props) {
  if (!insights.items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] px-4 py-8 text-center text-sm text-[var(--oa-muted)]">
        {dashboardCopy.sections.insights.emptyLabel}
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {insights.items.map((insight, idx) => (
        <li
          key={insight.ad_id + idx}
          className="rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-4"
        >
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[var(--oa-border)] bg-white px-2 py-1 text-xs text-[var(--oa-muted)]">
              {dashboardCopy.radarZoneLabels[
                insight.radar_zone as keyof typeof dashboardCopy.radarZoneLabels
              ] || "-"}
            </span>
            <span className="rounded-full border border-[var(--oa-border)] bg-white px-2 py-1 text-xs text-[var(--oa-muted)]">
              {dashboardCopy.decisionLabels[
                insight.decision as keyof typeof dashboardCopy.decisionLabels
              ] || "-"}
            </span>
          </div>
          <div className="mt-3 text-sm font-medium text-[var(--oa-ink)]">
            {insight.reason}
          </div>
        </li>
      ))}
    </ul>
  );
}
