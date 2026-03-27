import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FinalCtaSection() {
  const finalCta = landingCopy.finalCta;

  return (
    <section className="relative px-6 py-16 lg:py-18">
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div className="mx-auto max-w-5xl rounded-[34px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,18,35,0.98)_0%,rgba(8,16,32,0.94)_100%)] px-6 py-12 text-center shadow-[0_28px_70px_rgba(0,0,0,0.28)] sm:px-12">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] text-white md:text-5xl lg:text-[3.5rem]">
              {finalCta.titleLines?.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
              {finalCta.subtitle}
            </p>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="final-cta"
              className="mt-8 inline-flex items-center justify-center rounded-2xl bg-amber-400 px-8 py-4 text-base font-bold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-[0_18px_45px_rgba(251,191,36,0.28)]"
            >
              {finalCta.primaryCtaLabel}
            </button>

            <p className="mt-4 text-xs text-slate-500">{finalCta.note}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
