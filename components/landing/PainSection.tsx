import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function PainSection() {
  const section = landingCopy.product;

  return (
    <section id="produto" className="relative z-10 scroll-mt-24 px-6 py-18 lg:py-22">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="mx-auto max-w-5xl rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center sm:px-10">
            <h2 className="font-[var(--font-landing-display)] text-3xl font-extrabold leading-[1.16] tracking-[-0.02em] text-slate-100 sm:text-4xl lg:text-5xl">
              {section.statement ?? ""}
            </h2>
            <p className="mx-auto mt-4 max-w-3xl text-base text-slate-300 sm:text-lg">
              {section.statementSupport ?? ""}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
