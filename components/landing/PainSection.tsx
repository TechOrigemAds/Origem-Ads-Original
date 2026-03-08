import Reveal from "@/components/landing/Reveal";

type PainCard = {
  id: string;
  stat: string;
  label: string;
  title: string;
  bullets: string[];
};

const painCards: PainCard[] = [
  {
    id: "inflado",
    stat: "+3.1x",
    label: "ROI medio dos clientes",
    title: "Plataformas inflam resultados",
    bullets: [
      "Meta Ads mostra conversoes que nunca existiram",
      "Voce escala anuncios que nao vendem de verdade",
      "Origem cruza tudo com seu caixa real",
    ],
  },
  {
    id: "escala",
    stat: "12x",
    label: "Anuncios lucrativos identificados",
    title: "Voce nao sabe o que escalar",
    bullets: [
      "ROI calculado por produto real",
      "Decisao automatica: escalar, ajustar ou pausar",
      "Alertas em tempo real",
    ],
  },
  {
    id: "risco",
    stat: "R$18K",
    label: "Economizados em 30 dias",
    title: "Cada escala vira um risco",
    bullets: [
      "Sem dados confiaveis, voce aposta",
      "Com Origem, voce tem previsibilidade",
      "Historico completo de performance",
    ],
  },
];

export default function PainSection() {
  return (
    <section id="problema" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
            O problema
          </span>
          <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
            Pare de perder dinheiro
            <br />
            em anuncios ruins.
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-300">
            Origem Ads analisa ROI real e vendas confirmadas. Nao metrica inflada pelas plataformas.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {painCards.map((card, index) => (
            <Reveal key={card.id} delayMs={index * 90}>
              <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-7 transition-all hover:-translate-y-1 hover:border-blue-300/30 hover:shadow-[0_25px_45px_rgba(0,0,0,0.35)]">
                <p className="font-[var(--font-landing-display)] text-5xl font-extrabold leading-none text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
                  {card.stat}
                </p>
                <p className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">{card.label}</p>
                <h3 className="mt-4 text-xl font-semibold text-slate-100">{card.title}</h3>
                <ul className="mt-4 space-y-2">
                  {card.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2 text-sm text-slate-300">
                      <span className="mt-0.5 text-emerald-300">+</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
