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
    <section className="mb-6 rounded-3xl border border-emerald-400/20 bg-emerald-500/10 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.35)]">
      <p className="text-xs uppercase tracking-[0.16em] text-emerald-200">
        {dashboardCopy.activation.eyebrow}
      </p>

      <h3 className="mt-2 text-2xl font-semibold text-white">{recommendation}</h3>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-100">
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
          {getGoalLabel(goal)}
        </span>
        {confidenceLabel ? (
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
            {confidenceLabel}
          </span>
        ) : null}
      </div>

      <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-slate-400">{dashboardCopy.activation.fields.ad}</p>
          <p className="text-white">#{adId.slice(0, 8)}</p>
        </div>

        <div>
          <p className="text-slate-400">{dashboardCopy.activation.fields.campaign}</p>
          <p className="text-white">{campaignId || "-"}</p>
        </div>

        <div>
          <p className="text-slate-400">{dashboardCopy.activation.fields.revenue}</p>
          <p className="text-white">{formatCurrency(revenueSnapshot)}</p>
        </div>

        <div>
          <p className="text-slate-400">{dashboardCopy.activation.fields.profit}</p>
          <p className="text-white">{formatCurrency(profit)}</p>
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
                  ? "rounded-xl bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950"
                  : "rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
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
