import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FinalCtaSection() {
  const finalCta = landingCopy.finalCta;

  return (
    <section className="relative px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div
            className="relative mx-auto max-w-5xl overflow-hidden rounded-[34px] border px-6 py-9 text-center sm:px-10 lg:px-12 lg:py-10"
            style={{
              borderColor: "rgba(245,158,11,0.16)",
              background:
                "linear-gradient(180deg, rgba(24,24,27,0.98) 0%, rgba(9,9,11,1) 100%)",
              boxShadow:
                "0 28px 70px rgba(0,0,0,0.34), 0 0 0 1px rgba(245,158,11,0.04), inset 0 1px 0 rgba(255,255,255,0.03)",
            }}
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(245,158,11,0.55) 50%, rgba(255,255,255,0) 100%)",
              }}
            />
            <div
              className="pointer-events-none absolute -left-10 top-10 h-32 w-32 rounded-full blur-3xl"
              style={{ background: "var(--oa-amber-soft)" }}
            />
            <div
              className="pointer-events-none absolute -right-8 bottom-8 h-28 w-28 rounded-full blur-3xl"
              style={{ background: "var(--oa-red-soft)" }}
            />

            <h2
              className="relative font-[var(--font-landing-display)] text-4xl font-extrabold leading-[0.98] tracking-[-0.06em] md:text-5xl lg:text-[3.5rem]"
              style={{ color: "var(--oa-text-primary)" }}
            >
              {finalCta.titleLines?.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>

            <p
              className="relative mx-auto mt-5 max-w-2xl text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {finalCta.subtitle}
            </p>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="final-cta"
              className="landing-cta relative mt-6 inline-flex cursor-pointer items-center justify-center rounded-2xl px-8 py-4 text-base font-bold transition-transform duration-150 active:scale-[0.99]"
            >
              {finalCta.primaryCtaLabel}
            </button>

            {finalCta.note ? (
              <p
                className="relative mt-4 text-xs"
                style={{ color: "var(--oa-text-muted)" }}
              >
                {finalCta.note}
              </p>
            ) : null}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

