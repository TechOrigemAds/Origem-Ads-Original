import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";

type HowItWorksSectionProps = {
  copy: LandingCopy;
};

export default function HowItWorksSection({ copy }: HowItWorksSectionProps) {
  const section = copy.howItWorks;

  return (
    <section id="como-funciona" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] text-[var(--oa-ink-strong)] md:text-5xl">
              {section.title}
            </h2>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {section.steps.map((step, index) => (
            <Reveal key={step.number} delayMs={index * 90}>
              <div className="flex items-start gap-3 rounded-2xl bg-white/40 p-3">
                <span className="font-[var(--font-landing-display)] text-3xl font-extrabold leading-none text-[var(--oa-accent-strong)]">
                  {step.number}
                </span>
                <h3 className="text-base font-semibold text-[var(--oa-ink-strong)]">
                  {step.title}
                </h3>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
