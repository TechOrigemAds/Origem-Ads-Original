type ConfidenceLevel = "high" | "medium" | "low";

type ConfidenceIndicatorProps = {
  confidence: string | null | undefined;
};

function normalizeConfidence(value: string | null | undefined): ConfidenceLevel {
  const normalized = (value ?? "").toLowerCase();

  if (normalized.includes("high") || normalized.includes("alta")) {
    return "high";
  }

  if (normalized.includes("medium") || normalized.includes("media")) {
    return "medium";
  }

  return "low";
}

export default function ConfidenceIndicator({ confidence }: ConfidenceIndicatorProps) {
  const level = normalizeConfidence(confidence);

  const config: Record<ConfidenceLevel, { label: string; className: string }> = {
    high: {
      label: "Confianca alta",
      className: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
    },
    medium: {
      label: "Confianca media",
      className: "border-amber-400/35 bg-amber-500/15 text-amber-300",
    },
    low: {
      label: "Confianca baixa",
      className: "border-red-400/35 bg-red-500/15 text-red-300",
    },
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${config[level].className}`}
    >
      {config[level].label}
    </span>
  );
}
