import Link from "next/link";

type UpsellProCardProps = {
  daysOnTrial: number;
};

export default function UpsellProCard({ daysOnTrial }: UpsellProCardProps) {
  return (
    <section className="rounded-xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 p-5">
      <p className="text-xs uppercase tracking-[0.1em] text-cyan-200">Plano Lucro</p>
      <h3 className="mt-2 text-xl font-semibold text-white">Invista melhor com mais contexto da conta</h3>
      <p className="mt-2 text-sm text-slate-300">
        Voce esta no dia {daysOnTrial} do trial. O Lucro ajuda a enxergar onde aumentar com mais
        seguranca e mais contexto.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200">
          Oportunidades de aumento
        </span>
        <span className="rounded-full border border-cyan-300/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200">
          Mais contexto da conta
        </span>
      </div>
      <Link
        href="/?auth=signup&plan=lucro"
        data-auth-open="signup"
        data-auth-plan="lucro"
        className="mt-5 inline-flex rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
      >
        Escolher Lucro
      </Link>
    </section>
  );
}
