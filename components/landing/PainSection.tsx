import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function PainSection() {
  const section = landingCopy.product;

  return (
    <section id="produto" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="max-w-3xl">
            <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
              {section.eyebrow ?? ""}
            </span>
            <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
              {(section.titleLines ?? [])[0] ?? ""}
              <br />
              {(section.titleLines ?? [])[1] ?? ""}
            </h2>
            <p className="mt-4 text-lg text-slate-300">
              {section.subtitle ?? ""}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {(section.cards ?? []).map((card, index) => (
            <Reveal key={card.id} delayMs={index * 90}>
              <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-7 transition-all hover:-translate-y-1 hover:border-blue-300/30 hover:shadow-[0_25px_45px_rgba(0,0,0,0.35)]">
                <h3 className="text-xl font-semibold text-slate-100">
                  {card?.title ?? ""}
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  {card?.description ?? ""}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
