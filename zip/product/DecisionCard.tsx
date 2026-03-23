import ConfidenceIndicator from "@/components/product/ConfidenceIndicator";

type DecisionStatus = "SCALE" | "MAINTAIN" | "REDUCE";

type DecisionCardProps = {
  adName: string;
  roi: number;
  sales: number;
  decision: string;
  confidence: string;
  reason: string;
};

function normalizeDecision(value: string): DecisionStatus {
  const normalized = value.toUpperCase();

  if (normalized === "SCALE") {
    return "SCALE";
  }

  if (normalized === "MAINTAIN") {
    return "MAINTAIN";
  }

  return "REDUCE";
}

export default function DecisionCard({
  adName,
  roi,
  sales,
  decision,
  confidence,
  reason,
}: DecisionCardProps) {
  const status = normalizeDecision(decision);

  const decisionStyles: Record<DecisionStatus, { label: string; className: string }> = {
    SCALE: {
      label: "Escalar",
      className: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
    },
    MAINTAIN: {
      label: "Ajustar",
      className: "border-amber-400/35 bg-amber-500/15 text-amber-300",
    },
    REDUCE: {
      label: "Pausar",
      className: "border-red-400/35 bg-red-500/15 text-red-300",
    },
  };

  return (
    <article className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{adName}</p>
          <p className="mt-1 text-xs text-slate-400">ROI {roi.toFixed(2)}x · {sales} vendas</p>
        </div>

        <span
          className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${decisionStyles[status].className}`}
        >
          {decisionStyles[status].label}
        </span>
      </div>

      <p className="mt-3 text-sm text-slate-300">{reason}</p>

      <div className="mt-3">
        <ConfidenceIndicator confidence={confidence} />
      </div>
    </article>
  );
}
