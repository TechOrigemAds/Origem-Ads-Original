type UpsellProCardProps = {
  daysOnTrial: number;
};

export default function UpsellProCard({ daysOnTrial }: UpsellProCardProps) {
  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-slate-900/70 p-5">
      <p className="text-xs uppercase tracking-[0.16em] text-cyan-200">Plano Lucro</p>
      <h3 className="mt-2 text-xl font-semibold text-white">
        Veja onde vale aumentar antes de gastar mais
      </h3>

      <p className="mt-2 text-sm text-slate-300">
        Voce esta no dia {daysOnTrial} do trial. O Lucro mostra com mais frequencia
        onde existe oportunidade real de crescimento sem aumentar investimento no escuro.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200">
          Tudo do Protecao e mais:
        </span>
        <span className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200">
          Relatorios no WhatsApp
        </span>
        <span className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200">
          Leak detector
        </span>
        <span className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200">
          Mais sinais para decidir
        </span>
      </div>
    </section>
  );
}
