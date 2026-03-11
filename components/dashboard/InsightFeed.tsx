import { getDashboardCopy, type DashboardLocale } from "@/lib/dashboard/dashboardCopy";
import { decisionLabel, zoneLabel } from "@/lib/dashboard/dashboardMaps";

type Insight = {
  ad_id: string;
  radar_zone: string;
  decision: string;
  reason: string;
};

export default function InsightFeed({ insights, locale = "pt" }: { insights: Insight[]; locale?: DashboardLocale }) {
  const copy = getDashboardCopy(locale);

  if (!insights.length) {
    return <div className="py-8 text-center text-zinc-400">{copy.insights.empty}</div>;
  }

  return (
    <section className="mt-6">
      <h3 className="mb-3 text-lg font-semibold text-zinc-100">{copy.insights.title}</h3>
      <ul className="space-y-3">
        {insights.map((insight, idx) => (
          <li key={insight.ad_id + idx} className="flex flex-col gap-1 rounded-lg bg-zinc-900 p-4">
            <div className="flex items-center gap-2">
              <span className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-300">{zoneLabel(insight.radar_zone, locale)}</span>
              <span className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-300">{decisionLabel(insight.decision, locale)}</span>
            </div>
            <div className="mt-1 text-sm font-medium text-zinc-100">{insight.reason}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
