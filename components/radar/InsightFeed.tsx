import ConfidenceIndicator from "@/components/product/ConfidenceIndicator";
import { InsightItem } from "@/components/radar/types";

type InsightFeedProps = {
  insights: InsightItem[];
};

function formatRatio(value: number | null | undefined): string {
  const parsed = Number(value ?? 0);
  return `${(Number.isFinite(parsed) ? parsed : 0).toFixed(2)}x`;
}

function severityTone(severity: string | null | undefined): "g" | "a" | "r" {
  const normalized = String(severity ?? "").toLowerCase();
  if (normalized.includes("high") || normalized.includes("critical")) return "r";
  if (normalized.includes("medium") || normalized.includes("warn")) return "a";
  return "g";
}

function toneClasses(tone: "g" | "a" | "r") {
  if (tone === "g") {
    return {
      icon: "bg-emerald-500/15 text-emerald-300",
      title: "text-emerald-300",
    };
  }
  if (tone === "a") {
    return {
      icon: "bg-amber-400/12 text-amber-300",
      title: "text-amber-300",
    };
  }
  return {
    icon: "bg-rose-500/12 text-rose-300",
    title: "text-rose-300",
  };
}

export default function InsightFeed({ insights }: InsightFeedProps) {
  if (insights.length === 0) {
    return (
      <section className="rounded-[14px] border border-white/10 bg-white/[0.03] p-6">
        <p className="text-sm text-slate-300">Nenhum insight recente.</p>
      </section>
    );
  }

  return (
    <aside className="rounded-[14px] border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-base font-extrabold text-white">Alertas ativos</h2>
        <p className="mt-1 text-sm text-slate-400">Sinais mais recentes do sistema.</p>
      </div>

      <div className="space-y-3">
        {insights.slice(0, 6).map((insight, index) => {
          const tone = severityTone(insight.severity);
          const classes = toneClasses(tone);
          return (
            <article
              key={`${insight.ad_id ?? "ad"}-${insight.generated_at ?? "now"}-${index}`}
              className="rounded-[11px] border border-white/10 bg-[#162844] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.28)]"
            >
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg text-sm ${classes.icon}`}>
                  {tone === "g" ? "↗" : tone === "a" ? "!" : "✕"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-sm font-bold ${classes.title}`}>
                      {insight.insight_type ?? insight.insighttype ?? "Insight"}
                    </p>
                    <ConfidenceIndicator confidence={insight.confidence} />
                  </div>
                  <p className="mt-1 text-sm font-medium text-white">
                    {insight.ad_name ?? `Anúncio ${String(insight.ad_id ?? "").slice(0, 8)}`}
                  </p>
                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    {insight.message ?? insight.recommendation ?? insight.rationale ?? "Sem recomendação disponível."}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1">
                      ROI {formatRatio(insight.roi_30d)}
                    </span>
                    {insight.platform ? (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1">
                        {insight.platform}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </aside>
  );
}
