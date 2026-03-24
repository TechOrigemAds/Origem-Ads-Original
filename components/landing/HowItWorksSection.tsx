import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

type Step = {
  id: string;
  num: string;
  title: string;
  desc: string;
};

export default function HowItWorksSection() {
  const section = landingCopy.howItWorks;

  const steps: Step[] = (section.steps ?? []).map((step) => ({
    id: step?.id ?? "",
    num: step?.num ?? "",
    title: step?.title ?? "",
    desc: step?.desc ?? "",
  }));

  return (
    <section id="como-funciona" className="relative z-10 scroll-mt-24 px-6 py-18 lg:py-20">
      <div className="mx-auto max-w-[1080px]">
        <Reveal>
          <div className="text-center">
            <h2 className="font-[var(--font-landing-display)] text-3xl font-extrabold leading-[1.05] tracking-[-0.04em] text-slate-100 md:text-5xl">
              {section.titleLines?.join(" ") ?? ""}
            </h2>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.id} delayMs={index * 70}>
              <article className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">
                  {step.num ?? ""}
                </p>
                <h3 className="mt-3 text-xl font-bold text-slate-100">
                  {step.title ?? ""}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {step.desc ?? ""}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
