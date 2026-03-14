import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

type PainCard = {
  id: string;
  kicker: string;
  title: string;
  bullets: string[];
};

export default function PainSection() {
  const section = landingCopy.pain;
  const painCards: PainCard[] = section.cards.map((card) => ({
    id: card.id,
    kicker: card.kicker,
    title: card.title,
    bullets: [...card.bullets],
  }));

  return (
    <section id="problema" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
            {section.eyebrow}
          </span>
          <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
            {section.titleLines[0]}
            <br />
            {section.titleLines[1]}
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-300">
            {section.subtitle}
          </p>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {painCards.map((card, index) => (
            <Reveal key={card.id} delayMs={index * 90}>
              <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-7 transition-all hover:-translate-y-1 hover:border-blue-300/30 hover:shadow-[0_25px_45px_rgba(0,0,0,0.35)]">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
                  {card.kicker}
                </p>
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
