import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function PainSection() {
  const section = landingCopy.product;

  return (
    <section
      id="produto"
      className="relative z-10 scroll-mt-24 px-6 py-8 lg:py-10"
    >
      <div className="mx-auto max-w-[980px]">
        <Reveal>
          <div className="rounded-[28px] border border-white/7 bg-white/[0.025] px-6 py-7 text-center shadow-[0_18px_50px_rgba(2,8,23,0.18)] sm:px-10">
            <h2 className="mx-auto max-w-4xl font-[var(--font-landing-display)] text-[1.35rem] font-semibold leading-[1.5] tracking-[-0.015em] text-slate-200 sm:text-[1.55rem] lg:text-[1.7rem]">
              {section.statement ?? ""}
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-sm font-medium leading-relaxed text-slate-400 sm:text-[0.98rem]">
              {section.statementSupport ?? ""}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

