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

function toneStyles(tone: "g" | "a" | "r") {
  if (tone === "g") {
    return {
      iconBackground:
        "color-mix(in srgb, var(--oa-green) 12%, transparent 88%)",
      iconColor: "color-mix(in srgb, var(--oa-green) 72%, white 28%)",
      titleColor: "color-mix(in srgb, var(--oa-green) 72%, white 28%)",
    } as const;
  }
  if (tone === "a") {
    return {
      iconBackground: "var(--oa-amber-soft)",
      iconColor: "var(--oa-primary-light)",
      titleColor: "var(--oa-primary-light)",
    } as const;
  }
  return {
    iconBackground: "var(--oa-red-soft)",
    iconColor: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
    titleColor: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
  } as const;
}

const emptyStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 64%, transparent 36%)",
  background: "color-mix(in srgb, var(--oa-card) 62%, transparent 38%)",
} as const;

const listStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 76%, transparent 24%)",
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--oa-card) 94%, black 6%) 0%, var(--oa-bg) 100%)",
} as const;

const itemStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 62%, transparent 38%)",
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-low) 82%, black 18%) 0%, color-mix(in srgb, var(--oa-card) 92%, black 8%) 100%)",
  boxShadow: "0 12px 40px rgba(0, 0, 0, 0.24)",
} as const;

const chipStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 56%, transparent 44%)",
  background: "color-mix(in srgb, var(--oa-card) 48%, transparent 52%)",
} as const;

export default function InsightFeed({ insights }: InsightFeedProps) {
  if (insights.length === 0) {
    return (
      <section
        className="rounded-[14px] border p-6"
        style={emptyStyle}
      >
        <p className="text-sm" style={{ color: "var(--oa-text-secondary)" }}>
          Nenhum insight recente.
        </p>
      </section>
    );
  }

  return (
    <aside
      className="rounded-[14px] border p-5 sm:p-6"
      style={listStyle}
    >
      <div className="space-y-3">
        {insights.slice(0, 6).map((insight, index) => {
          const tone = severityTone(insight.severity);
          const styles = toneStyles(tone);

          return (
            <article
              key={`${insight.ad_id ?? "ad"}-${insight.generated_at ?? "now"}-${index}`}
              className="rounded-[11px] border p-4"
              style={itemStyle}
            >
              <div className="flex items-start gap-3">
                <div
                  className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg text-sm"
                  style={{
                    background: styles.iconBackground,
                    color: styles.iconColor,
                  }}
                >
                  {tone === "g" ? "↗" : tone === "a" ? "!" : "✕"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className="text-sm font-bold"
                      style={{ color: styles.titleColor }}
                    >
                      {insight.insight_type ??
                        insight.insighttype ??
                        "Insight"}
                    </p>
                    <ConfidenceIndicator confidence={insight.confidence} />
                  </div>
                  <p
                    className="mt-1 text-sm font-medium"
                    style={{ color: "var(--oa-text-primary)" }}
                  >
                    {insight.ad_name ??
                      `Anúncio ${String(insight.ad_id ?? "").slice(0, 8)}`}
                  </p>
                  <p
                    className="mt-2 text-xs leading-6"
                    style={{ color: "var(--oa-text-secondary)" }}
                  >
                    {insight.message ??
                      insight.recommendation ??
                      insight.rationale ??
                      "Sem recomendação disponível."}
                  </p>
                  <div
                    className="mt-3 flex flex-wrap items-center gap-2 text-[11px]"
                    style={{ color: "var(--oa-text-secondary)" }}
                  >
                    <span
                      className="rounded-full border px-2 py-1"
                      style={chipStyle}
                    >
                      ROI {formatRatio(insight.roi_30d)}
                    </span>
                    {insight.platform ? (
                      <span
                        className="rounded-full border px-2 py-1"
                        style={chipStyle}
                      >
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