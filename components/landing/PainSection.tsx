import Reveal from "@/components/landing/Reveal";

type ScenarioCard = {
  id: string;
  tag: string;
  title: string;
  action: string;
  tone: "emerald" | "amber" | "rose";
};

const scenarios: ScenarioCard[] = [
  {
    id: "cenario-02",
    tag: "Cenário 02",
    title: "Conversa qualificada subindo",
    action: "Escalar",
    tone: "emerald",
  },
  {
    id: "cenario-c1",
    tag: "Cenário C1",
    title: "Muito clique, pouca conversa",
    action: "Ajustar",
    tone: "amber",
  },
  {
    id: "cenario-03",
    tag: "Cenário 03",
    title: "Gasto alto, retorno fraco",
    action: "Pausar",
    tone: "rose",
  },
];

const toneClasses = {
  emerald: {
    bar: "bg-emerald-400",
    action: "text-emerald-300",
  },
  amber: {
    bar: "bg-amber-400",
    action: "text-amber-300",
  },
  rose: {
    bar: "bg-rose-400",
    action: "text-rose-300",
  },
} as const;

export default function PainSection() {
  return (
    <section className="relative px-6 py-14 lg:py-16">
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div className="rounded-[30px] border border-white/8 bg-[linear-gradient(180deg,rgba(8,18,36,0.92)_0%,rgba(7,17,35,0.9)_100%)] px-5 py-10 sm:px-8 lg:px-10">
            <h2 className="text-center font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">
              Decisões baseadas em dados reais, não em intuição
            </h2>

            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {scenarios.map((scenario, index) => {
                const tone = toneClasses[scenario.tone];

                return (
                  <Reveal key={scenario.id} delayMs={index * 80}>
                    <article className="rounded-[20px] border border-white/8 bg-[#050d1d] px-5 py-5 shadow-[0_16px_40px_rgba(0,0,0,0.22)]">
                      <span className={`mb-4 block h-[3px] w-8 rounded-full ${tone.bar}`} />
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                        {scenario.tag}
                      </p>
                      <h3 className="mt-3 text-xl font-bold text-white">{scenario.title}</h3>
                      <p className={`mt-4 text-sm font-semibold ${tone.action}`}>→ {scenario.action}</p>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-8 rounded-[30px] border border-white/6 bg-[#020816] px-6 py-14 text-center shadow-[0_18px_60px_rgba(0,0,0,0.18)] sm:px-10">
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500">
              Nosso propósito
            </p>
            <h3 className="mx-auto mt-5 max-w-4xl font-[var(--font-landing-display)] text-3xl font-extrabold leading-[1.05] tracking-[-0.05em] text-white sm:text-4xl lg:text-5xl">
              Origem Ads <span className="text-slate-500">não cria anúncios.</span>
              <br />
              Ele mostra quais anúncios <span className="text-amber-400">já trazem clientes</span> e
              <br className="hidden sm:block" /> quais estão queimando dinheiro.
            </h3>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
