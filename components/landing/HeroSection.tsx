import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

type PreviewCard = {
  id: string;
  status: string;
  title: string;
  value: string;
  metric: string;
  tone: "emerald" | "amber" | "rose";
};

const previewCards: PreviewCard[] = [
  {
    id: "scale",
    status: "Status sugerido",
    title: "Escalar",
    value: "R$ 12,40",
    metric: "Custo por Venda",
    tone: "emerald",
  },
  {
    id: "adjust",
    status: "Status sugerido",
    title: "Ajustar",
    value: "458",
    metric: "Cliques x Leads",
    tone: "amber",
  },
  {
    id: "pause",
    status: "Status sugerido",
    title: "Pausar",
    value: "R$ 890,00",
    metric: "Gasto sem Retorno",
    tone: "rose",
  },
];

const toneClassMap = {
  emerald: {
    accent: "border-emerald-400/70",
    title: "text-emerald-300",
    iconBg: "bg-emerald-400/12",
    iconStroke: "text-emerald-300",
    glow: "shadow-[0_0_0_1px_rgba(74,222,128,0.12)]",
  },
  amber: {
    accent: "border-amber-400/80",
    title: "text-amber-300",
    iconBg: "bg-amber-400/12",
    iconStroke: "text-amber-300",
    glow: "shadow-[0_0_0_1px_rgba(251,191,36,0.12)]",
  },
  rose: {
    accent: "border-rose-400/80",
    title: "text-rose-300",
    iconBg: "bg-rose-400/12",
    iconStroke: "text-rose-300",
    glow: "shadow-[0_0_0_1px_rgba(251,113,133,0.12)]",
  },
} as const;

function ToneIcon({ tone }: { tone: PreviewCard["tone"] }) {
  if (tone === "emerald") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
        <path d="M6 14l4-4 3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (tone === "amber") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
        <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function HeroSection() {
  const hero = landingCopy.hero;

  return (
    <section className="relative px-4 pb-10 pt-24 sm:px-6 lg:px-8 lg:pb-16 lg:pt-28">
      <div className="mx-auto max-w-[1200px]">
        <div className="overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(135deg,rgba(15,23,42,0.95)_0%,rgba(17,24,39,0.92)_46%,rgba(18,32,54,0.88)_100%)] shadow-[0_28px_90px_rgba(0,0,0,0.42)]">
          <div className="grid gap-10 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-10 lg:py-12">
            <Reveal>
              <div className="max-w-[560px]">
                <div className="inline-flex items-center rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
                  {hero.eyebrow ?? ""}
                </div>

                <h1 className="mt-6 font-[var(--font-landing-display)] text-[2.35rem] font-extrabold leading-[0.98] tracking-[-0.06em] text-white sm:text-5xl lg:text-[4rem]">
                  <span className="block">Veja quais</span>
                  <span className="block">anúncios trazem</span>
                  <span className="block">clientes — e</span>
                  <span className="block text-amber-400">quais estão</span>
                  <span className="block text-amber-400">queimando</span>
                  <span className="block text-amber-400">dinheiro.</span>
                </h1>

                <p className="mt-5 max-w-[520px] text-sm leading-relaxed text-slate-300 sm:text-base lg:text-lg">
                  {hero.subtitle ?? ""}
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    data-auth-open="signup"
                    data-auth-plan="protecao"
                    data-auth-source="hero-primary"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-bold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-[0_18px_40px_rgba(251,191,36,0.32)]"
                  >
                    {hero.primaryCtaLabel ?? ""}
                    <span aria-hidden="true">→</span>
                  </button>

                  <a
                    href="#como-funciona"
                    className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-slate-100 transition-all hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.08]"
                  >
                    {hero.secondaryCtaLabel ?? ""}
                  </a>
                </div>
              </div>
            </Reveal>

            <Reveal delayMs={120}>
              <div className="relative">
                <div className="pointer-events-none absolute inset-x-12 top-2 h-32 rounded-full bg-emerald-500/10 blur-3xl" />
                <div className="pointer-events-none absolute bottom-0 left-8 h-24 w-24 rounded-full bg-amber-400/10 blur-3xl" />

                <div className="relative space-y-4 rounded-[28px] border border-white/6 bg-white/[0.03] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-5 lg:p-6">
                  {previewCards.map((card) => {
                    const tone = toneClassMap[card.tone];

                    return (
                      <article
                        key={card.id}
                        className={`relative overflow-hidden rounded-[22px] border border-white/8 bg-[#101928]/92 px-4 py-4 sm:px-5 sm:py-5 ${tone.glow}`}
                      >
                        <div className={`absolute left-0 top-0 h-full w-[3px] ${tone.accent}`} />
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                              {card.status}
                            </p>
                            <p className={`mt-2 text-xl font-bold ${tone.title}`}>{card.title}</p>
                          </div>

                          <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${tone.iconBg} ${tone.iconStroke}`}>
                            <ToneIcon tone={card.tone} />
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-end gap-2 text-white">
                          <span className="text-3xl font-extrabold tracking-[-0.04em]">{card.value}</span>
                          <span className="pb-1 text-xs text-slate-400">{card.metric}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
