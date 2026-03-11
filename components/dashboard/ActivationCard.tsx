type ActivationCardProps = {
  adId: string;
  campaignId: string;
  roas: number;
  profit: number;
  recommendation: string;
};

export function ActivationCard({
  adId,
  campaignId,
  roas,
  profit,
  recommendation,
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
    </section>
  );
}
