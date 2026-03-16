import { dashboardCopy } from "@/lib/copy/dashboardCopy";

type DashboardPlanStripProps = {
  compact?: boolean;
};

export default function DashboardPlanStrip({
  compact = false,
}: DashboardPlanStripProps) {
  const copy = dashboardCopy.planLevels;

  return (
    <section className="oa-panel-soft p-5">
      <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
        {copy.eyebrow}
      </p>
      <h2 className="mt-2 text-lg font-semibold text-[var(--oa-ink-strong)]">
        {copy.title}
      </h2>
      {!compact ? (
        <p className="mt-2 text-sm text-[var(--oa-muted)]">{copy.subtitle}</p>
      ) : null}

      <div className={`mt-4 grid gap-3 ${compact ? "md:grid-cols-3" : ""}`}>
        {copy.items.map((item, index) => (
          <div
            key={item.name}
            className={`rounded-2xl border px-4 py-4 ${
              index === 1
                ? "border-[rgba(34,91,216,0.18)] bg-[rgba(34,91,216,0.08)]"
                : "border-[var(--oa-border)] bg-white/80"
            }`}
          >
            <p className="text-sm font-semibold text-[var(--oa-ink-strong)]">
              {item.name}
            </p>
            <p className="mt-2 text-sm text-[var(--oa-muted)]">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
