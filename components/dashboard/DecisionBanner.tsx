import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { DashboardViewModel } from "@/lib/dashboard/view-model";

type Props = {
  decisionBanner: DashboardViewModel["decisionBanner"];
};

const bannerStyle = {
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--oa-card) 94%, black 6%) 0%, var(--oa-bg) 100%)",
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 76%, transparent 24%)",
  boxShadow: "0 24px 80px rgba(0, 0, 0, 0.34)",
} as const;

function impactCardStyle(estimatedImpact: number) {
  if (estimatedImpact < 0) {
    return {
      borderColor: "color-mix(in srgb, var(--oa-red) 30%, transparent 70%)",
      background: "var(--oa-red-soft)",
      labelColor: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
      valueColor: "var(--oa-text-primary)",
    } as const;
  }

  return {
    borderColor: "color-mix(in srgb, var(--oa-primary) 30%, transparent 70%)",
    background: "var(--oa-amber-soft)",
    labelColor: "var(--oa-primary-light)",
    valueColor: "var(--oa-text-primary)",
  } as const;
}

export default function DecisionBanner({ decisionBanner }: Props) {
  const { primary, secondary, estimatedImpact } = decisionBanner;
  const impactStyle =
    estimatedImpact !== null ? impactCardStyle(estimatedImpact) : null;

  return (
    <section className="mt-6 rounded-3xl border p-6" style={bannerStyle}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p
            className="text-xs uppercase tracking-[0.16em]"
            style={{ color: "var(--oa-text-muted)" }}
          >
            {dashboardCopy.banner.eyebrow}
          </p>
          <h2
            className="mt-2 text-3xl font-semibold"
            style={{ color: "var(--oa-text-primary)" }}
          >
            {primary || dashboardCopy.banner.fallbackPrimary}
          </h2>
          {secondary ? (
            <p
              className="mt-2 max-w-3xl text-sm"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {secondary}
            </p>
          ) : null}
        </div>

        {estimatedImpact !== null && impactStyle ? (
          <div
            className="rounded-2xl border px-4 py-3 text-sm font-semibold"
            style={{
              borderColor: impactStyle.borderColor,
              background: impactStyle.background,
            }}
          >
            <span style={{ color: impactStyle.labelColor }}>
              {dashboardCopy.banner.impactLabel}
            </span>
            <div
              className="mt-1 text-2xl"
              style={{ color: impactStyle.valueColor }}
            >
              R${" "}
              {Math.abs(estimatedImpact).toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
              })}
            </div>
          </div>
        ) : null}
      </div>

      {estimatedImpact !== null && estimatedImpact < 0 ? (
        <div
          className="mt-4 text-sm"
          style={{
            color: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
          }}
        >
          {dashboardCopy.banner.impactDescription}
        </div>
      ) : null}
    </section>
  );
}