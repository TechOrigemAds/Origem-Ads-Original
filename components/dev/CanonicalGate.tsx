import type { CanonicalGateData } from "@/components/dev/types";

type CanonicalGateProps = {
  data: CanonicalGateData;
};

function statusClassName(status: CanonicalGateData["status"]): string {
  if (status === "critical") return "control-room-status-chip control-room-status-critical";
  if (status === "warning") return "control-room-status-chip control-room-status-warning";
  return "control-room-status-chip control-room-status-pass";
}

export default function CanonicalGate({ data }: CanonicalGateProps) {
  const cards = [
    { label: "Canonical", value: data.canonicalCount },
    { label: "Fallback", value: data.fallbackCount },
    { label: "Missing (active)", value: data.missingCount },
    { label: "Historical debt", value: data.historicalDebtCount },
  ];

  return (
    <section className="control-room-card-soft rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--oa-text-secondary)]">
          Canonical Gate
        </h2>
        <span className={`rounded-full px-2.5 py-1 text-xs uppercase ${statusClassName(data.status)}`}>
          {data.status}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
