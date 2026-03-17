import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";

type Step = {
  id: string;
  num: string;
  title: string;
  desc: string;
};

type HowItWorksSectionProps = {
  copy: LandingCopy;
};

export default function HowItWorksSection({ copy }: HowItWorksSectionProps) {
  const section = copy.howItWorks;
  const steps: Step[] = section.steps.map((step) => ({
    id: step.id,
    num: step.num,
    title: step.title,
    desc: step.desc,
  }));

  return (
    <section id="como-funciona" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <span className="oa-eyebrow">{section.eyebrow}</span>
            <h2 className="mt-5 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-6xl">
              {section.titleLines[0]}
              <br />
              {section.titleLines[1]}
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.id} delayMs={index * 90}>
              <article className="oa-panel h-full p-8">
                <p className="font-[var(--font-landing-display)] text-5xl font-extrabold leading-none text-[var(--oa-accent-strong)]">
                  {step.num}
                </p>
                <h3 className="mt-4 text-2xl font-bold text-[var(--oa-ink-strong)]">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--oa-muted)]">{step.desc}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
