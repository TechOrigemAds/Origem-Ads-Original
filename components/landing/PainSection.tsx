import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";

type PainSectionProps = {
  copy: LandingCopy;
};

export default function PainSection({ copy }: PainSectionProps) {
  const section = copy.product;

  return (
    <section id="produto" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <span className="oa-eyebrow">{section.eyebrow}</span>
            <h2 className="mt-5 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-6xl">
              {section.titleLines[0]}
              <br />
              {section.titleLines[1]}
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-[var(--oa-muted)]">{section.subtitle}</p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {section.cards.map((card, index) => (
            <Reveal key={card.id} delayMs={index * 90}>
              <article className="oa-panel h-full p-7">
                <h3 className="text-xl font-semibold text-[var(--oa-ink-strong)]">{card.title}</h3>
                <p className="mt-4 text-sm leading-relaxed text-[var(--oa-muted)]">{card.description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
