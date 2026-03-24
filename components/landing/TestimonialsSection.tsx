import Reveal from "@/components/landing/Reveal";

const outcomes = [
  {
    title: "Pare desperdício cedo",
    body: "Quando a campanha consome verba sem sinal suficiente, o sistema ajuda a enxergar isso antes de insistir mais alguns dias no escuro.",
  },
  {
    title: "Ajuste com mais critério",
    body: "Em vez de mexer em tudo ao mesmo tempo, você identifica onde existe sinal fraco, risco ou leitura inconclusiva.",
  },
  {
    title: "Escale com mais segurança",
    body: "Quando aparece oportunidade real, a decisão deixa de nascer do impulso e passa a nascer de evidência operacional.",
  },
];

export default function TestimonialsSection() {
  return (
    <section className="relative z-10 px-6 py-10 lg:py-14">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="grid gap-6 lg:grid-cols-[1.05fr_1.95fr]">
            <div className="rounded-[28px] border border-white/10 bg-[#0b1220] p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-200/80">
                o que muda na prática
              </p>
              <h2 className="mt-4 font-[var(--font-landing-display)] text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-4xl">
                O produto não existe para enfeitar dashboard.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Ele existe para reduzir cegueira operacional e encurtar o caminho entre dado bruto e decisão útil.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {outcomes.map((item) => (
                <article
                  key={item.title}
                  className="rounded-[24px] border border-white/10 bg-white/[0.04] p-6"
                >
                  <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
