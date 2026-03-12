type PolicyStatusTone = "positive" | "warning" | "neutral";

type Props = {
  actionType?: "scale_campaign" | "review_campaign" | null;
  recommendation: string;
  hasRecommendation?: boolean | null;
  emptyStateReason?: string | null;
  policyStatusLabel?: string | null;
  policyStatusTone?: PolicyStatusTone | null;
  policyCriteriaLabel?: string | null;
  explanation?: string | null;
  confidence?: "high" | "medium" | "low" | null;
  reasons?: string[] | null;
  ctaLabel?: string | null;
  ctaEnabled?: boolean | null;
  freshnessLabel?: string | null;
  adId: string;
  campaignId: string;
  roas: number;
  profit: number;
};

const CONFIDENCE_LABELS: Record<string, string> = {
  high: "Alta confiança",
  medium: "Confiança média",
  low: "Baixa confiança",
};

export default function ActivationCard({
  actionType,
  recommendation,
  hasRecommendation,
  emptyStateReason,
  policyStatusLabel,
  policyStatusTone,
  policyCriteriaLabel,
  explanation,
  confidence,
  reasons,
  ctaLabel,
  ctaEnabled,
  freshnessLabel,
  adId,
  campaignId,
  roas,
  profit,
}: Props) {
  const isEmptyState = hasRecommendation === false;
  const resolvedCtaLabel = isEmptyState ? "Aguardando sinal" : (ctaLabel ?? "Aplicar recomendação");
  const resolvedCtaEnabled = isEmptyState ? false : (ctaEnabled ?? true);
  const policyStatusToneClass = policyStatusTone === "positive"
    ? "text-emerald-200/90"
    : policyStatusTone === "warning"
      ? "text-amber-200/90"
      : "text-zinc-300";

  return (
    <section className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-100">
      <div className="flex items-center justify-between gap-2">
        {isEmptyState ? (
          <p className="text-xs uppercase tracking-wide text-emerald-200">Ação recomendada</p>
        ) : (
          <p className="text-xs uppercase tracking-wide text-emerald-200">Ação recomendada ({actionType})</p>
        )}
        {!isEmptyState && confidence && CONFIDENCE_LABELS[confidence] ? (
          <span className="rounded-full border border-emerald-300/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] text-emerald-100">
            {CONFIDENCE_LABELS[confidence]}
          </span>
        ) : null}
      </div>

      {!isEmptyState && freshnessLabel ? (
        <p className="mt-1 text-[11px] text-emerald-200/80">{freshnessLabel}</p>
      ) : null}

      {policyStatusLabel ? (
        <p className={`mt-1 text-[11px] ${policyStatusToneClass}`}>{policyStatusLabel}</p>
      ) : null}

      {policyCriteriaLabel ? (
        <p className="mt-1 text-[11px] text-zinc-300">{policyCriteriaLabel}</p>
      ) : null}

      {isEmptyState ? (
        <>
          <h2 className="mt-1 text-lg font-semibold">Nenhuma recomendação pronta agora</h2>
          <p className="mt-1 text-xs text-emerald-200/90">
            {emptyStateReason ?? "Assim que houver sinal suficiente, o sistema mostra a próxima melhor ação."}
          </p>
        </>
      ) : (
        <>
          <h2 className="mt-1 text-lg font-semibold">{recommendation}</h2>
          {explanation ? <p className="mt-1 text-xs text-emerald-200/90">{explanation}</p> : null}
          {reasons && reasons.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {reasons.slice(0, 3).map((reason) => (
                <span
                  key={reason}
                  className="rounded-full border border-emerald-300/30 bg-emerald-500/5 px-2 py-0.5 text-[11px] text-emerald-100/90"
                >
                  {reason}
                </span>
              ))}
            </div>
          ) : null}
          <p className="mt-1 text-sm text-emerald-200">Ad {adId} · Campanha {campaignId}</p>
          <p className="mt-2 text-sm text-emerald-50">ROAS {roas.toFixed(2)} · Lucro {profit.toFixed(2)}</p>
        </>
      )}

      <button
        type="button"
        disabled={!resolvedCtaEnabled}
        aria-disabled={!resolvedCtaEnabled}
        className="mt-3 rounded-md border border-emerald-300/40 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {resolvedCtaLabel}
      </button>
    </section>
  );
}
