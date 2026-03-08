import Reveal from "@/components/landing/Reveal";

type Testimonial = {
  id: string;
  quote: string;
  name: string;
  role: string;
  avatar: string;
};

const testimonials: Testimonial[] = [
  {
    id: "marcos",
    quote:
      "Descobri que 3 dos meus 8 anuncios respondiam por quase toda receita. Pausei os ruins e o ROI praticamente dobrou em semanas.",
    name: "Marcos Oliveira",
    role: "E-commerce de moda - R$45k/mes em ads",
    avatar: "M",
  },
  {
    id: "ana",
    quote:
      "A plataforma de ads dizia uma coisa e o caixa dizia outra. Com a Origem, passei a tomar decisao com dado real de venda.",
    name: "Ana Lima",
    role: "Infoprodutora - Lancamentos de alto volume",
    avatar: "A",
  },
  {
    id: "rafael",
    quote:
      "Ferramenta essencial para quem opera trafego. Em 48 horas eu ja tinha clareza de onde estava perdendo margem.",
    name: "Rafael Costa",
    role: "Gestor de trafego - 15+ clientes",
    avatar: "R",
  },
];

export default function TestimonialsSection() {
  return (
    <section id="depoimentos" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="text-center">
            <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
              Depoimentos
            </span>
            <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
              Quem usa nao volta
              <br />
              para o achismo.
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {testimonials.map((item, index) => (
            <Reveal key={item.id} delayMs={index * 90}>
              <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-7 transition-all hover:-translate-y-1 hover:border-blue-300/30">
                <p className="mb-4 text-amber-300">*****</p>
                <p className="text-sm italic leading-relaxed text-slate-300">{item.quote}</p>

                <div className="mt-5 flex items-center gap-3">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-emerald-400 text-sm font-bold text-white">
                    {item.avatar}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{item.name}</p>
                    <p className="text-xs text-slate-400">{item.role}</p>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
