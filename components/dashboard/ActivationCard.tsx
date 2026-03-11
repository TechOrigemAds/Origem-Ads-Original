import { recordActivationActionAction } from "@/app/dashboard/actions";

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
  return (
    <section className="mb-6 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-6">
      <p className="text-xs uppercase tracking-wide text-emerald-200">
        Primeira decisao recomendada
      </p>

      <h3 className="mt-2 text-xl font-semibold text-white">{recommendation}</h3>

      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-slate-400">Ad</p>
          <p className="text-white">{adId}</p>
        </div>

        <div>
          <p className="text-slate-400">Campanha</p>
          <p className="text-white">{campaignId}</p>
        </div>

        <div>
          <p className="text-slate-400">ROAS</p>
          <p className="text-white">{roas.toFixed(2)}</p>
        </div>

        <div>
          <p className="text-slate-400">Lucro</p>
          <p className="text-white">{profit.toFixed(2)}</p>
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

        <div className="flex gap-3">
          <button
            type="submit"
            name="action_type"
            value="scale_campaign"
            className="rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950"
          >
            Escalar campanha
          </button>

          <button
            type="submit"
            name="action_type"
            value="review_campaign"
            className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white"
          >
            Revisar campanha
          </button>
        </div>
      </form>
    </section>
  );
}
