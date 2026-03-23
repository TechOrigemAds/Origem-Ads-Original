import ConfidenceIndicator from "@/components/product/ConfidenceIndicator";
import { InsightItem } from "@/components/radar/types";

type InsightFeedProps = {
  insights: InsightItem[];
};

function formatRatio(value: number | null | undefined): string {
  const parsed = Number(value ?? 0);
  return `${(Number.isFinite(parsed) ? parsed : 0).toFixed(2)}x`;
}

export default function InsightFeed({ insights }: InsightFeedProps) {
  if (insights.length === 0) {
    return (
      <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
        <h2 className="text-lg font-semibold text-white">Insight Feed</h2>
        <p className="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">
          Nenhum insight recente para este tenant.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
      <h2 className="text-lg font-semibold text-white">Insight Feed</h2>

      <div className="mt-4 space-y-3">
        {insights.slice(0, 12).map((insight, index) => (
          <article
            key={`${insight.ad_id ?? "ad"}-${insight.generated_at ?? "now"}-${index}`}
            className="rounded-lg border border-slate-700 bg-slate-900/70 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-slate-100">
                  {insight.ad_name ?? `Ad ${String(insight.ad_id ?? "").slice(0, 8)}`}
                </p>
                <p className="mt-1 text-xs text-slate-400">{insight.platform ?? "plataforma"}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-200">
                  {insight.insight_type ?? "insight"}
                </span>
                <span className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-200">
                  ROI {formatRatio(insight.roi_30d)}
                </span>
                <ConfidenceIndicator confidence={insight.confidence} />
              </div>
            </div>

            <p className="mt-3 text-sm text-slate-300">
              {insight.recommendation ?? insight.rationale ?? "Sem recomendacao disponivel."}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
