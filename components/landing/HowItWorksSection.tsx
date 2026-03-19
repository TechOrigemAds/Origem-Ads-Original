import Reveal from "@/components/landing/Reveal";
import type { LandingHowItWorksData } from "@/lib/landing/types";

type HowItWorksSectionProps = {
  data: LandingHowItWorksData;
};

export default function HowItWorksSection({
  data,
}: HowItWorksSectionProps) {
  return (
    <section
      id="como-funciona"
      className="relative z-10 scroll-mt-24 px-6 py-24"
    >
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] text-[var(--oa-ink-strong)] md:text-5xl">
              {data.title}
            </h2>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {data.steps.map((step, index) => (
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