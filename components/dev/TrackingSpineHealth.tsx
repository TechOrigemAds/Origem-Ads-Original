import type { TrackingSpineHealthData } from "@/components/dev/types";

type TrackingSpineHealthProps = {
  data: TrackingSpineHealthData;
};

function statusClassName(status: TrackingSpineHealthData["status"]): string {
  if (status === "critical") return "control-room-status-chip control-room-status-critical";
  if (status === "warning") return "control-room-status-chip control-room-status-warning";
  return "control-room-status-chip control-room-status-pass";
}

export default function TrackingSpineHealth({ data }: TrackingSpineHealthProps) {
  const cards = [
    { label: "Sessions 24h", value: data.trackingSessions24h },
    { label: "Clicks 24h", value: data.clickEvents24h },
    { label: "Orders 24h", value: data.orders24h },
    { label: "Attribution 24h", value: data.attribution24h },
  ];

  return (
    <section className="control-room-card-soft rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--oa-text-secondary)]">
          Tracking Spine Health
        </h2>
        <span className={`rounded-full px-2.5 py-1 text-xs uppercase ${statusClassName(data.status)}`}>
          {data.status}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[var(--oa-card-border)] bg-[color:var(--oa-card-inner)]/70 p-4"
          >
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-text-muted)]">{card.label}</p>
            <p className="mt-2 font-mono text-2xl text-[var(--oa-primary-light)]">{card.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
