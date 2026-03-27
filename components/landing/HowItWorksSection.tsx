import Reveal from "@/components/landing/Reveal";
import type { ReactNode } from "react";
import { landingCopy } from "@/lib/copy/landingCopy";

type IconKind = "connect" | "see" | "decide";

const iconMap: Record<IconKind, ReactNode> = {
  connect: (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
      <path
        d="M12 3v4M12 17v4M4.93 6.93l2.83 2.83M16.24 16.24l2.83 2.83M3 12h4M17 12h4M4.93 17.07l2.83-2.83M16.24 7.76l2.83-2.83"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  see: (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
      <path
        d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  decide: (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
      <path
        d="M6 18 18 6M8 6h10v10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

export default function HowItWorksSection() {
  const section = landingCopy.howItWorks;

  const steps = (section.steps ?? []).map((step, index) => ({
    id: step.id,
    title: step.title,
    desc: step.desc,
    icon: (index === 0 ? "connect" : index === 1 ? "see" : "decide") as IconKind,
  }));

  return (
    <section id="como-funciona" className="relative px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
      <div
        className="mx-auto max-w-[1120px] overflow-hidden rounded-[30px] border px-5 py-10 sm:px-8 lg:px-10"
        style={{
          borderColor: "rgba(255,255,255,0.08)",
          background:
            "linear-gradient(180deg, rgba(24,24,27,0.94) 0%, rgba(9,9,11,0.98) 100%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
        }}
      >
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <h2
              className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl lg:text-5xl"
              style={{ color: "var(--oa-text-primary)" }}
            >
              {section.titleLines?.join(" ") ?? ""}
            </h2>

            <p
              className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {section.eyebrow ?? ""}
            </p>
          </div>
        </Reveal>

        <div className="relative mt-10 grid gap-8 md:grid-cols-3 md:gap-6">
          <div
            className="pointer-events-none absolute left-1/2 top-8 hidden h-px w-[68%] -translate-x-1/2 md:block"
            style={{
              background:
                "linear-gradient(90deg, rgba(255,255,255,0.02) 0%, rgba(245,158,11,0.18) 50%, rgba(255,255,255,0.02) 100%)",
            }}
          />

          {steps.map((step, index) => (
            <Reveal key={step.id} delayMs={index * 90}>
              <article className="relative text-center">
                <div
                  className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full border shadow-[0_12px_40px_rgba(0,0,0,0.26)]"
                  style={{
                    borderColor: "rgba(245,158,11,0.18)",
                    background:
                      "linear-gradient(180deg, rgba(24,24,27,1) 0%, rgba(9,9,11,1) 100%)",
                    color: "var(--oa-amber)",
                  }}
                >
                  {iconMap[step.icon]}
                </div>

                <h3
                  className="mt-5 text-2xl font-bold tracking-[-0.03em]"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  {step.title}
                </h3>

                <p
                  className="mx-auto mt-3 max-w-xs text-sm leading-relaxed sm:text-[15px]"
                  style={{ color: "var(--oa-text-secondary)" }}
                >
                  {step.desc}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}