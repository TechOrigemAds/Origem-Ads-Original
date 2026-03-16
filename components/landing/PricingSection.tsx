import Link from "next/link";
import { headers } from "next/headers";
import Reveal from "@/components/landing/Reveal";
import { getCommercialRequestContext } from "@/lib/billingConfig";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";

type PricingSectionProps = {
  variant?: "landing" | "full";
  isAuthenticated?: boolean;
};

export default async function PricingSection({
  variant = "full",
  isAuthenticated = false,
}: PricingSectionProps) {
  const requestHeaders = await headers();
  const pricing = getPricingPresentation(
    getCommercialRequestContext(requestHeaders)
  );

  return (
    <section id="precos" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <span className="oa-eyebrow">
              {variant === "landing" ? pricing.landing.eyebrow : pricing.hero.eyebrow}
            </span>
            <h2 className="mt-5 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-6xl">
              {variant === "landing" ? pricing.landing.title : pricing.hero.title}
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-[var(--oa-muted)]">
              {variant === "landing" ? pricing.landing.subtitle : pricing.hero.subtitle}
            </p>
            {variant === "full" ? (
              <p className="mt-4 text-sm text-[var(--oa-muted-soft)]">
                {pricing.hero.valueStatement}
              </p>
            ) : null}
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {pricing.plans.map((plan, index) => (
            <Reveal key={plan.id} delayMs={index * 90}>
              <article
                className={`h-full rounded-[28px] border p-7 text-left shadow-[0_18px_44px_rgba(15,23,40,0.06)] ${
                  plan.featured
                    ? "border-[rgba(34,91,216,0.18)] bg-[rgba(34,91,216,0.06)]"
                    : "border-[var(--oa-border)] bg-[var(--oa-surface)]"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                      {plan.role}
                    </p>
                    <h3 className="mt-2 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                      {plan.name}
                    </h3>
                  </div>
                  {plan.badge ? (
                    <span className="rounded-full border border-[rgba(34,91,216,0.14)] bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--oa-accent-strong)]">
                      {plan.badge}
                    </span>
                  ) : null}
                </div>

                <div className="mt-6">
                  <div className="flex items-end gap-2">
                    <span className="font-[var(--font-landing-display)] text-5xl font-extrabold leading-none tracking-[-0.05em] text-[var(--oa-ink-strong)]">
                      {plan.price}
                    </span>
                    {plan.period ? (
                      <span className="pb-1 text-sm text-[var(--oa-muted)]">{plan.period}</span>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm text-[var(--oa-muted)]">{plan.description}</p>
                </div>

                <div className="mt-5 rounded-2xl border border-[var(--oa-border)] bg-white/70 px-4 py-4">
                  <p className="text-sm font-medium text-[var(--oa-ink)]">{plan.gain}</p>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-[var(--oa-ink)]">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={isAuthenticated ? "/dashboard" : `/?auth=signup&plan=${plan.id}`}
                  data-auth-open={!isAuthenticated ? "signup" : undefined}
                  data-auth-plan={!isAuthenticated ? plan.id : undefined}
                  data-auth-source={!isAuthenticated ? `pricing-${plan.id}` : undefined}
                  className={`mt-7 inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold ${
                    plan.featured ? "oa-button-primary" : "oa-button-secondary"
                  }`}
                >
                  {isAuthenticated ? sharedCopy.actions.openDashboard : plan.ctaLabel}
                </Link>
              </article>
            </Reveal>
          ))}
        </div>

        {variant === "full" ? (
          <Reveal delayMs={180}>
            <div className="oa-panel mt-10 flex flex-col gap-5 px-6 py-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                  {pricing.shortcuts.eyebrow}
                </p>
                <h3 className="mt-2 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                  {pricing.shortcuts.title}
                </h3>
                <p className="mt-2 text-sm text-[var(--oa-muted)]">
                  {pricing.shortcuts.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  href={isAuthenticated ? "/dashboard" : "/?auth=signup"}
                  data-auth-open={!isAuthenticated ? "signup" : undefined}
                  data-auth-source={!isAuthenticated ? "pricing-shortcut-signup" : undefined}
                  className="oa-button-primary px-5 py-3 text-sm"
                >
                  {isAuthenticated ? sharedCopy.actions.openDashboard : pricing.shortcuts.signupCtaLabel}
                </Link>
                <Link href="/login" className="oa-button-secondary px-5 py-3 text-sm">
                  {pricing.shortcuts.dashboardCtaLabel}
                </Link>
              </div>
            </div>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
