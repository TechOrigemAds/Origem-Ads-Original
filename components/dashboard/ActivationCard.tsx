import { recordActivationActionAction } from "@/app/dashboard/actions";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";

type ActivationCardProps = {
  adId: string;
  campaignId: string;
  roas: number;
  profit: number;
  revenueSnapshot?: number | null;
  spendSnapshot?: number | null;
  recommendation: string;
  goal: string | null;
  confidence: string | null;
};

type ActivationActionValue = "scale_campaign" | "review_campaign";

function getGoalLabel(goal: string | null): string {
  if (goal === "increase_sales") {
    return dashboardCopy.activation.goalLabels.increaseSales;
  }

  if (goal === "reduce_waste") {
    return dashboardCopy.activation.goalLabels.reduceWaste;
  }

  return dashboardCopy.activation.goalLabels.fallback;
}

function getConfidenceLabel(confidence: string | null): string | null {
  if (confidence === "high") {
    return dashboardCopy.activation.confidenceLabels.high;
  }

  if (confidence === "medium") {
    return dashboardCopy.activation.confidenceLabels.medium;
  }

  if (confidence === "low") {
    return dashboardCopy.activation.confidenceLabels.low;
  }

  return null;
}

function getActionOrder(
  goal: string | null
): Array<{ label: string; value: ActivationActionValue; primary: boolean }> {
  if (goal === "increase_sales") {
    return [
      {
        label: dashboardCopy.activation.actions.primaryScale,
        value: "scale_campaign",
        primary: true,
      },
      {
        label: dashboardCopy.activation.actions.secondaryReview,
        value: "review_campaign",
        primary: false,
      },
    ];
  }

  return [
    {
      label: dashboardCopy.activation.actions.primaryReview,
      value: "review_campaign",
      primary: true,
    },
    {
      label: dashboardCopy.activation.actions.secondaryScale,
      value: "scale_campaign",
      primary: false,
    },
  ];
}

function formatCurrency(value: number | null | undefined): string {
  return `R$ ${(value ?? 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
  })}`;
}

export function ActivationCard({
  adId,
  campaignId,
  roas,
  profit,
  revenueSnapshot,
  spendSnapshot,
  recommendation,
  goal,
  confidence,
}: ActivationCardProps) {
  const actions = getActionOrder(goal);
  const confidenceLabel = getConfidenceLabel(confidence);

  return (
    <section className="oa-panel mb-6 border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] px-6 py-6">
      <p className="oa-eyebrow text-[#166534]">{dashboardCopy.activation.eyebrow}</p>

      <h3 className="mt-3 text-2xl font-semibold text-[var(--oa-ink-strong)]">{recommendation}</h3>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-[var(--oa-ink)]">
        <span className="rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1">
          {getGoalLabel(goal)}
        </span>
        {confidenceLabel ? (
          <span className="rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1">
            {confidenceLabel}
          </span>
        ) : null}
      </div>

      <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-[var(--oa-muted)]">{dashboardCopy.activation.fields.ad}</p>
          <p className="text-[var(--oa-ink-strong)]">#{adId.slice(0, 8)}</p>
        </div>

        <div>
          <p className="text-[var(--oa-muted)]">{dashboardCopy.activation.fields.campaign}</p>
          <p className="text-[var(--oa-ink-strong)]">{campaignId || "-"}</p>
        </div>

        <div>
          <p className="text-[var(--oa-muted)]">{dashboardCopy.activation.fields.revenue}</p>
          <p className="text-[var(--oa-ink-strong)]">{formatCurrency(revenueSnapshot)}</p>
        </div>

        <div>
          <p className="text-[var(--oa-muted)]">{dashboardCopy.activation.fields.profit}</p>
          <p className="text-[var(--oa-ink-strong)]">{formatCurrency(profit)}</p>
        </div>
      </div>

      <form action={recordActivationActionAction} className="mt-5">
        <input type="hidden" name="ad_id" value={adId} />
        <input type="hidden" name="campaign_id" value={campaignId} />
        <input type="hidden" name="recommendation" value={recommendation} />
        <input type="hidden" name="goal_snapshot" value={goal ?? ""} />
        <input
          type="hidden"
          name="revenue_snapshot"
          value={revenueSnapshot ?? ""}
        />
        <input
          type="hidden"
          name="spend_snapshot"
          value={spendSnapshot ?? ""}
        />
        <input type="hidden" name="roas_snapshot" value={roas} />
        <input type="hidden" name="profit_snapshot" value={profit} />
        <input
          type="hidden"
          name="confidence_snapshot"
          value={confidence ?? ""}
        />

        <div className="flex flex-wrap gap-3">
          {actions.map((action) => (
            <button
              key={action.value}
              type="submit"
              name="action_type"
              value={action.value}
              className={
                action.primary
                  ? "oa-button-primary px-4 py-2 text-sm"
                  : "oa-button-secondary px-4 py-2 text-sm"
              }
            >
              {action.label}
            </button>
          ))}
        </div>
      </form>
    </section>
  );
}
