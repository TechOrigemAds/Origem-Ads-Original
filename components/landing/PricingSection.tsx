import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";

export default function PricingSection() {
  const plans = landingCopy.plans;
  const pricingPresentation = getPricingPresentation();
  const protecaoPlan = (pricingPresentation.plans ?? []).find((plan) => plan.id === "protecao");
  const lucroPlan = (pricingPresentation.plans ?? []).find((plan) => plan.id === "lucro");

  return (
    <section id="planos" className="relative scroll-mt-24 px-6 py-14 lg:py-16">
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div className="text-center">
            <h2 className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl lg:text-5xl">
              {plans.title}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
              {plans.subtitle}
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-8 lg:grid-cols-2 lg:items-stretch">
          <Reveal>
            <article className="flex h-full flex-col rounded-[32px] border border-white/8 bg-[linear-gradient(180deg,rgba(10,14,24,0.98)_0%,rgba(9,14,24,0.95)_100%)] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.28)] sm:p-8">
              <div className="inline-flex w-fit rounded-full border border-amber-400/15 bg-amber-400/10 px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
                Popular para começar
              </div>

              <h3 className="mt-6 text-4xl font-extrabold tracking-[-0.04em] text-white">{plans.protecaoTitle}</h3>
              <p className="mt-3 max-w-sm text-base leading-relaxed text-slate-300">{plans.protecaoDescription}</p>

              <div className="mt-8 flex items-end gap-2 text-white">
                <span className="text-5xl font-extrabold tracking-[-0.05em]">{protecaoPlan?.price ?? "R$197"}</span>
                <span className="pb-2 text-base text-slate-400">{protecaoPlan?.period ?? "/ mês"}</span>
              </div>

              <ul className="mt-8 space-y-4">
                {(plans.protecaoBullets ?? []).map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm font-medium text-slate-200 sm:text-[15px]">
                    <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-10">
                <button
                  type="button"
                  data-auth-open="signup"
                  data-auth-plan="protecao"
                  data-auth-source="pricing-protecao"
                  className="inline-flex w-full items-center justify-center rounded-2xl bg-amber-400 px-6 py-4 text-base font-bold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-[0_16px_40px_rgba(251,191,36,0.28)]"
                >
                  {plans.protecaoCtaLabel}
                </button>
              </div>
            </article>
          </Reveal>

          <Reveal delayMs={110}>
            <article className="relative flex h-full flex-col rounded-[32px] border border-emerald-400/45 bg-[linear-gradient(180deg,rgba(8,18,18,0.98)_0%,rgba(6,14,12,0.96)_100%)] p-6 shadow-[0_28px_70px_rgba(0,0,0,0.34),0_0_0_1px_rgba(16,185,129,0.08)] sm:p-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex rounded-full border border-emerald-400/18 bg-emerald-400/10 px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  Melhor valor
                </span>
                <span className="inline-flex rounded-full border border-emerald-400/18 bg-emerald-400/10 px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  Economize 20%
                </span>
              </div>

              <h3 className="mt-6 text-4xl font-extrabold tracking-[-0.04em] text-white">{plans.lucroTitle}</h3>
              <p className="mt-3 max-w-sm text-base leading-relaxed text-slate-200">{plans.lucroDescription}</p>

              <div className="mt-8 flex items-end gap-2 text-white">
                <span className="text-5xl font-extrabold tracking-[-0.05em]">{lucroPlan?.price ?? "R$397"}</span>
                <span className="pb-2 text-base text-slate-300">{lucroPlan?.period ?? "/ mês"}</span>
              </div>

              <p className="mt-2 text-sm font-semibold text-emerald-300">{plans.lucroFinePrint}</p>

              <ul className="mt-8 space-y-4">
                {(plans.lucroBullets ?? []).map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm font-medium text-slate-100 sm:text-[15px]">
                    <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-10">
                <button
                  type="button"
                  data-auth-open="signup"
                  data-auth-plan="lucro"
                  data-auth-source="pricing-lucro"
                  className="inline-flex w-full items-center justify-center rounded-2xl bg-emerald-400 px-6 py-4 text-base font-bold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-emerald-300 hover:shadow-[0_18px_45px_rgba(16,185,129,0.28)]"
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
