import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function SocialProofSection() {
  const section = landingCopy.proof;

  return (
    <section id="exemplo" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="max-w-3xl">
            <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
              {section.eyebrow}
            </span>
            <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
              {section.titleLines[0]}
              <br />
              {section.titleLines[1]}
            </h2>
            <p className="mt-4 text-lg text-slate-300">{section.subtitle}</p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <Reveal>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
              <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                  {section.beforeTitle}
                </p>
                <ul className="mt-4 space-y-3 text-sm text-slate-300">
                  {section.beforeItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>

              <article className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-cyan-100">
                  {section.afterTitle}
                </p>
                <ul className="mt-4 space-y-3 text-sm text-slate-100">
                  {section.afterItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            </div>
          </Reveal>

          <Reveal delayMs={90}>
            <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                {section.exampleTitle}
              </p>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {section.exampleCards.map((card) => (
                  <div key={card.id} className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
                      {card.label}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-100">{card.body}</p>
                  </div>
                ))}
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
