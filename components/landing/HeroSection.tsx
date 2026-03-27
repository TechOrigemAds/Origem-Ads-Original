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
    accent: "bg-emerald-400",
    title: "text-emerald-300",
    iconBg: "bg-emerald-400/10",
    iconStroke: "text-emerald-300",
    ring: "shadow-[0_0_0_1px_rgba(74,222,128,0.10)]",
  },
  amber: {
    accent: "bg-amber-400",
    title: "text-amber-300",
    iconBg: "bg-amber-400/10",
    iconStroke: "text-amber-300",
    ring: "shadow-[0_0_0_1px_rgba(251,191,36,0.10)]",
  },
  rose: {
    accent: "bg-rose-400",
    title: "text-rose-300",
    iconBg: "bg-rose-400/10",
    iconStroke: "text-rose-300",
    ring: "shadow-[0_0_0_1px_rgba(251,113,133,0.10)]",
  },
} as const;

function ToneIcon({ tone }: { tone: PreviewCard["tone"] }) {
  if (tone === "emerald") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
        <path
          d="M6 14l4-4 3 3 5-6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (tone === "amber") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
        <path
          d="M5 12h14M12 5v14"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path
        d="M8 8l8 8M16 8l-8 8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function HeroSection() {
  const hero = landingCopy.hero;

  return (
    <section className="relative px-4 pb-10 pt-24 sm:px-6 lg:px-8 lg:pb-16 lg:pt-28">
      <div className="mx-auto max-w-[1200px]">
        <div className="landing-hero-card overflow-hidden rounded-[32px] bg-[linear-gradient(135deg,rgba(9,9,11,0.98)_0%,rgba(17,17,20,0.96)_48%,rgba(9,9,11,0.98)_100%)]">
          <div className="grid gap-10 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-10 lg:py-12">
            <Reveal>
              <div className="max-w-[580px]">
                <div
                  className="inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]"
                  style={{
                    borderColor: "var(--oa-amber-border-soft)",
                    background: "var(--oa-amber-soft)",
                    color: "var(--oa-amber)",
                  }}
                >
                  {hero.eyebrow ?? ""}
                </div>

                <h1 className="mt-6 font-[var(--font-landing-display)] text-[2.35rem] font-extrabold leading-[0.98] tracking-[-0.06em] text-[var(--oa-text-primary)] sm:text-5xl lg:text-[4rem]">
                  <span className="block">Veja quais</span>
                  <span className="block">
                    anúncios trazem{" "}
                    <span style={{ color: "var(--oa-amber)" }}>clientes</span>
                  </span>
                  <span className="block">— e quais estão</span>
                  <span className="block" style={{ color: "var(--oa-red)" }}>
                    queimando dinheiro.
                  </span>
                </h1>

                <p
                  className="mt-5 max-w-[520px] text-sm leading-relaxed sm:text-base lg:text-lg"
                  style={{ color: "var(--oa-text-secondary)" }}
                >
                  {hero.subtitle ?? ""}
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    data-auth-open="signup"
                    data-auth-plan="protecao"
                    data-auth-source="hero-primary"
                    className="landing-cta inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold"
                  >
                    {hero.primaryCtaLabel ?? ""}
                    <span aria-hidden="true">→</span>
                  </button>

                  <a
                    href="#como-funciona"
                    className="inline-flex items-center justify-center rounded-xl border px-6 py-3.5 text-sm font-semibold transition-all hover:-translate-y-0.5"
                    style={{
                      borderColor: "rgba(255,255,255,0.10)",
                      background: "rgba(255,255,255,0.04)",
                      color: "var(--oa-text-primary)",
                    }}
                  >
                    {hero.secondaryCtaLabel ?? ""}
                  </a>
                </div>
              </div>
            </Reveal>

            <Reveal delayMs={120}>
              <div className="relative">
                <div
                  className="pointer-events-none absolute -top-2 left-10 h-28 w-44 rounded-full blur-3xl"
                  style={{ background: "var(--oa-amber-soft)" }}
                />
                <div
                  className="pointer-events-none absolute bottom-2 right-8 h-24 w-24 rounded-full blur-3xl"
                  style={{ background: "var(--oa-red-soft)" }}
                />

                <div
                  className="relative space-y-4 rounded-[28px] border p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-5 lg:p-6"
                  style={{
                    borderColor: "rgba(255,255,255,0.06)",
                    background: "rgba(255,255,255,0.03)",
                  }}
                >
                  {previewCards.map((card) => {
                    const tone = toneClassMap[card.tone];

                    return (
                      <article
                        key={card.id}
                        className={`relative overflow-hidden rounded-[22px] px-4 py-4 sm:px-5 sm:py-5 ${tone.ring}`}
                        style={{
                          border: "1px solid rgba(255,255,255,0.06)",
                          background:
                            "linear-gradient(180deg, rgba(24,24,27,0.96) 0%, rgba(9,9,11,0.96) 100%)",
                        }}
                      >
                        <div className={`absolute left-0 top-0 h-full w-[3px] ${tone.accent}`} />

                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p
                              className="text-[10px] font-semibold uppercase tracking-[0.16em]"
                              style={{ color: "var(--oa-text-muted)" }}
                            >
                              {card.status}
                            </p>
                            <p className={`mt-2 text-xl font-bold ${tone.title}`}>{card.title}</p>
                          </div>

                          <span
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${tone.iconBg} ${tone.iconStroke}`}
                          >
                            <ToneIcon tone={card.tone} />
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-end gap-2">
                          <span className="text-3xl font-extrabold tracking-[-0.04em] text-[var(--oa-text-primary)]">
                            {card.value}
                          </span>
                          <span
                            className="pb-1 text-xs"
                            style={{ color: "var(--oa-text-secondary)" }}
                          >
                            {card.metric}
                          </span>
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