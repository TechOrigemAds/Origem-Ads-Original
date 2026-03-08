import Reveal from "@/components/landing/Reveal";

type Step = {
  id: string;
  num: string;
  title: string;
  desc: string;
};

const steps: Step[] = [
  {
    id: "step1",
    num: "01",
    title: "Gere seu link rastreavel",
    desc: "Em dois cliques voce cria links unicos para cada anuncio, conectados direto a sua loja ou landing page.",
  },
  {
    id: "step2",
    num: "02",
    title: "Coloque no seu anuncio",
    desc: "Substitua o link no anuncio e capture clique e venda com precisao, sem dependencia de cookies de terceiros.",
  },
  {
    id: "step3",
    num: "03",
    title: "Receba decisoes automaticas",
    desc: "Origem cruza ROI real com vendas confirmadas e te diz claramente: escalar, ajustar ou pausar cada criativo.",
  },
];

export default function HowItWorksSection() {
  return (
    <section id="como-funciona" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="text-center">
            <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
              Como funciona
            </span>
            <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
              Saber quando escalar
              <br />
              muda o lucro da operacao.
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.id} delayMs={index * 90}>
              <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-8 transition-all hover:border-blue-300/30 hover:shadow-[0_24px_40px_rgba(0,0,0,0.28)]">
                <p className="font-[var(--font-landing-display)] text-6xl font-extrabold leading-none text-transparent [background-image:linear-gradient(135deg,rgba(59,130,246,0.45),rgba(6,214,160,0.3))] [background-clip:text]">
                  {step.num}
                </p>
                <h3 className="mt-4 text-2xl font-bold text-slate-100">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">{step.desc}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
