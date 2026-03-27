import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="M5 10.5l3.2 3.2L15 7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function PricingSection() {
  const plans = landingCopy.plans;
  const pricingPresentation = getPricingPresentation();

  const protecaoPlan = (pricingPresentation.plans ?? []).find((plan) => plan.id === "protecao");
  const lucroPlan = (pricingPresentation.plans ?? []).find((plan) => plan.id === "lucro");

  return (
    <section id="planos" className="relative scroll-mt-24 px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
      <div className="mx-auto max-w-[1180px]">
        <Reveal>
          <div className="mx-auto max-w-[760px] text-center">
            <h2
              className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl lg:text-5xl"
              style={{ color: "var(--oa-text-primary)" }}
            >
              {plans.title}
            </h2>

            <p
              className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {plans.subtitle}
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:gap-7">
          <Reveal>
            <article
              className="relative flex h-full flex-col overflow-hidden rounded-[30px] border p-6 sm:p-8"
              style={{
                borderColor: "rgba(255,255,255,0.08)",
                background:
                  "linear-gradient(180deg, rgba(24,24,27,0.96) 0%, rgba(9,9,11,0.98) 100%)",
                boxShadow: "0 28px 80px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(245,158,11,0.24) 50%, rgba(255,255,255,0) 100%)",
                }}
              />

              <div
                className="inline-flex w-fit items-center rounded-full border px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
                style={{
                  borderColor: "var(--oa-amber-border-soft)",
                  background: "var(--oa-amber-soft)",
                  color: "var(--oa-amber)",
                }}
              >
                Popular para começar
              </div>

              <h3
                className="mt-6 text-4xl font-extrabold tracking-[-0.05em]"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {plans.protecaoTitle}
              </h3>

              <p
                className="mt-3 max-w-sm text-base leading-relaxed"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                {plans.protecaoDescription}
              </p>

              <div
                className="mt-8 flex items-end gap-2"
                style={{ color: "var(--oa-text-primary)" }}
              >
                <span className="text-5xl font-extrabold tracking-[-0.06em]">
                  {protecaoPlan?.price ?? "R$197"}
                </span>
                <span className="pb-2 text-base" style={{ color: "var(--oa-text-secondary)" }}>
                  {protecaoPlan?.period ?? "/ mês"}
                </span>
              </div>

              <ul className="mt-8 space-y-4">
                {(plans.protecaoBullets ?? []).map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-sm font-medium sm:text-[15px]"
                    style={{ color: "var(--oa-text-primary)" }}
                  >
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                      style={{
                        borderColor: "rgba(245,158,11,0.20)",
                        background: "rgba(245,158,11,0.10)",
                        color: "var(--oa-amber)",
                      }}
                    >
                      <CheckIcon />
                    </span>
                    <span className="leading-relaxed" style={{ color: "var(--oa-text-secondary)" }}>
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-10">
                <button
                  type="button"
                  data-auth-open="signup"
                  data-auth-plan="protecao"
                  data-auth-source="pricing-protecao"
                  className="inline-flex w-full items-center justify-center rounded-2xl border px-6 py-4 text-base font-bold transition-all hover:-translate-y-0.5"
                  style={{
                    borderColor: "rgba(255,255,255,0.10)",
                    background: "rgba(255,255,255,0.04)",
                    color: "var(--oa-text-primary)",
                  }}
                >
                  {plans.protecaoCtaLabel}
                </button>
              </div>
            </article>
          </Reveal>

          <Reveal delayMs={110}>
            <article
              className="relative flex h-full flex-col overflow-hidden rounded-[30px] border p-6 sm:p-8"
              style={{
                borderColor: "rgba(245,158,11,0.30)",
                background:
                  "linear-gradient(180deg, rgba(24,24,27,0.98) 0%, rgba(9,9,11,1) 100%)",
                boxShadow:
                  "0 34px 90px rgba(0,0,0,0.36), 0 0 0 1px rgba(245,158,11,0.08), 0 0 36px rgba(245,158,11,0.10)",
              }}
            >
              <div
                className="pointer-events-none absolute -right-10 top-10 h-28 w-28 rounded-full blur-3xl"
                style={{ background: "var(--oa-amber-soft)" }}
              />
              <div
                className="pointer-events-none absolute left-8 top-0 h-px w-[70%]"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(245,158,11,0.65) 45%, rgba(255,255,255,0) 100%)",
                }}
              />

              <div className="relative flex flex-wrap items-center gap-3">
                <span
                  className="inline-flex rounded-full border px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
                  style={{
                    borderColor: "rgba(245,158,11,0.20)",
                    background: "rgba(245,158,11,0.10)",
                    color: "var(--oa-amber)",
                  }}
                >
                  Melhor valor
                </span>

                <span
                  className="inline-flex rounded-full border px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
                  style={{
                    borderColor: "rgba(255,255,255,0.10)",
                    background: "rgba(255,255,255,0.04)",
                    color: "var(--oa-text-secondary)",
                  }}
                >
                  Mais clareza para escalar
                </span>
              </div>

              <h3
                className="relative mt-6 text-4xl font-extrabold tracking-[-0.05em]"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {plans.lucroTitle}
              </h3>

              <p
                className="relative mt-3 max-w-sm text-base leading-relaxed"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                {plans.lucroDescription}
              </p>

              <div
                className="relative mt-8 flex items-end gap-2"
                style={{ color: "var(--oa-text-primary)" }}
              >
                <span className="text-5xl font-extrabold tracking-[-0.06em]">
                  {lucroPlan?.price ?? "R$397"}
                </span>
                <span className="pb-2 text-base" style={{ color: "var(--oa-text-secondary)" }}>
                  {lucroPlan?.period ?? "/ mês"}
                </span>
              </div>

              {plans.lucroFinePrint ? (
                <p
                  className="relative mt-2 text-sm font-semibold"
                  style={{ color: "var(--oa-amber)" }}
                >
                  {plans.lucroFinePrint}
                </p>
              ) : null}

              <ul className="relative mt-8 space-y-4">
                {(plans.lucroBullets ?? []).map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-sm font-medium sm:text-[15px]"
                    style={{ color: "var(--oa-text-primary)" }}
                  >
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                      style={{
                        borderColor: "rgba(245,158,11,0.20)",
                        background: "rgba(245,158,11,0.10)",
                        color: "var(--oa-amber)",
                      }}
                    >
                      <CheckIcon />
                    </span>
                    <span className="leading-relaxed" style={{ color: "var(--oa-text-secondary)" }}>
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-10">
                <button
                  type="button"
                  data-auth-open="signup"
                  data-auth-plan="lucro"
                  data-auth-source="pricing-lucro"
                  className="landing-cta inline-flex w-full items-center justify-center rounded-2xl px-6 py-4 text-base font-bold"
                >
                  {plans.lucroCtaLabel}
                </button>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}