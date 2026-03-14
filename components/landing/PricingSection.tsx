import Link from "next/link";
import { headers } from "next/headers";
import Reveal from "@/components/landing/Reveal";
import { getCommercialRequestContext } from "@/lib/billingConfig";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";

type PricingSectionProps = {
  variant?: "landing" | "full";
};

export default async function PricingSection({
  variant = "full",
}: PricingSectionProps) {
  const requestHeaders = await headers();
  const pricing = getPricingPresentation(
    getCommercialRequestContext(requestHeaders)
  );
  const featuredPlan =
    pricing.plans.find((plan) => plan.featured) ??
    pricing.plans[1] ??
    pricing.plans[0];

  return (
    <section id="precos" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px] text-center">
        <Reveal>
          <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
            {variant === "landing" ? pricing.landing.eyebrow : pricing.hero.eyebrow}
          </span>
          <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
            {variant === "landing" ? pricing.landing.title : pricing.hero.title}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-300">
            {variant === "landing" ? pricing.landing.subtitle : pricing.hero.subtitle}
          </p>
          {variant === "full" ? (
            <p className="mx-auto mt-4 max-w-2xl text-sm text-cyan-100">
              {pricing.hero.valueStatement}
            </p>
          ) : null}
        </Reveal>

        {variant === "landing" ? (
          <Reveal delayMs={120}>
            <article className="mx-auto mt-12 max-w-3xl rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 p-8 text-left shadow-[0_30px_60px_rgba(0,0,0,0.35)]">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="font-[var(--font-landing-display)] text-3xl font-bold text-slate-100">
                    {pricing.landing.cardTitle}
                  </p>
                  <p className="mt-2 text-sm text-slate-300">
                    {pricing.landing.cardSubtitle}
                  </p>
                </div>
                <div>
                  <p className="font-[var(--font-landing-display)] text-5xl font-extrabold text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
                    {featuredPlan.price}
                  </p>
                  <p className="text-sm text-slate-400">
                    {featuredPlan.period || ""}
                  </p>
                </div>
              </div>

              <ul className="mt-6 grid gap-3 text-sm text-slate-100 md:grid-cols-2">
                {pricing.landing.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <Link
                href="/?auth=signup&plan=protecao"
                data-auth-open="signup"
                data-auth-plan="protecao"
                data-auth-source="pricing-landing"
                className="mt-7 inline-flex rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-200"
              >
                {pricing.landing.ctaLabel}
              </Link>
            </article>
          </Reveal>
        ) : (
          <div className="mx-auto mt-12 grid max-w-6xl gap-6 lg:grid-cols-3">
            {pricing.plans.map((plan, index) => (
              <Reveal key={plan.id} delayMs={index * 100}>
                <article
                  className={`relative h-full rounded-3xl border p-8 text-left transition-all hover:-translate-y-1 hover:shadow-[0_30px_60px_rgba(0,0,0,0.35)] ${plan.className}`}
                >
                  {plan.badge ? (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white">
                      {plan.badge}
                    </div>
                  ) : null}

                  <p className="font-[var(--font-landing-display)] text-2xl font-bold text-slate-100">
                    {plan.name}
                  </p>

                  <div className="mt-3 flex items-end gap-1">
                    <span className="font-[var(--font-landing-display)] text-5xl font-extrabold leading-none text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
                      {plan.price}
                    </span>
                    {plan.period ? (
                      <span className="mb-1 text-base text-slate-400">
                        {plan.period}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-3 text-sm text-slate-300">{plan.description}</p>
                  <p className="mt-4 rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm text-slate-100">
                    {plan.gain}
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-center gap-2 text-sm text-slate-200"
                      >
                        <span className="text-emerald-300">+</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={`/?auth=signup&plan=${plan.id}`}
                    data-auth-open="signup"
                    data-auth-plan={plan.id}
                    data-auth-source={`pricing-${plan.id}`}
                    className={`mt-7 block rounded-xl px-4 py-3 text-center text-sm font-semibold transition-all ${
                      plan.featured
                        ? "bg-gradient-to-br from-blue-500 to-blue-700 text-white hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(59,130,246,0.45)]"
                        : "border border-white/15 bg-transparent text-slate-100 hover:border-blue-300/35 hover:bg-white/[0.05]"
                    }`}
                  >
                    {plan.ctaLabel}
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
