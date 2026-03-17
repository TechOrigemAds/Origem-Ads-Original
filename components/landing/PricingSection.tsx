import Link from "next/link";
import { headers } from "next/headers";
import Reveal from "@/components/landing/Reveal";
import { getCommercialRequestContext } from "@/lib/billingConfig";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import {
  getPricingPresentation,
  type PricingPlanView,
  type PricingScaleView,
} from "@/lib/copy/pricingCopy";
import type { SiteLocale } from "@/lib/locale";

type PricingSectionProps = {
  variant?: "landing" | "full";
  isAuthenticated?: boolean;
  locale?: SiteLocale;
};

function getPlanSurface(plan: PricingPlanView) {
  if (plan.id === "lucro") {
    return {
      articleClassName:
        "border-[rgba(34,91,216,0.14)] bg-[rgba(34,91,216,0.04)] shadow-[0_18px_44px_rgba(15,23,40,0.08)] lg:border-[rgba(34,91,216,0.2)] lg:bg-[linear-gradient(180deg,rgba(34,91,216,0.08),rgba(255,255,255,0.94))] lg:shadow-[0_26px_60px_rgba(15,23,40,0.12)]",
      badgeLabel: plan.badge,
      buttonClassName: "oa-button-secondary",
      orderClassName: "order-1 lg:order-2 lg:-translate-y-3",
    };
  }

  return {
    articleClassName:
      "border-[rgba(15,23,40,0.08)] bg-[var(--oa-surface)] shadow-[0_18px_44px_rgba(15,23,40,0.06)]",
    badgeLabel: plan.badge,
    buttonClassName: "oa-button-secondary",
    orderClassName: "order-2 lg:order-1",
  };
}

function getScaleSurface(scale: PricingScaleView) {
  return {
    articleClassName:
      "border-[var(--oa-border)] bg-[rgba(255,255,255,0.78)] shadow-[0_14px_36px_rgba(15,23,40,0.04)]",
    badgeLabel: scale.badge,
    buttonClassName: "oa-button-secondary",
    orderClassName: "order-3 lg:order-3",
  };
}

export default async function PricingSection({
  variant = "full",
  isAuthenticated = false,
  locale,
}: PricingSectionProps) {
  const resolvedLocale = locale ?? "pt-BR";
  const requestHeaders = await headers();
  const sharedCopy = getSharedCopy(resolvedLocale);
  const pricing = getPricingPresentation(
    {
      ...getCommercialRequestContext(requestHeaders),
      locale: resolvedLocale,
    }
  );
  const protecaoPlan = pricing.plans.find((plan) => plan.id === "protecao");
  const lucroPlan = pricing.plans.find((plan) => plan.id === "lucro");
  const recurringPlans = [lucroPlan, protecaoPlan].filter(
    (plan): plan is PricingPlanView => Boolean(plan)
  );
  const headline = variant === "landing" ? pricing.landing.title : pricing.hero.title;
  const subtitle =
    variant === "landing" ? pricing.landing.subtitle : pricing.hero.subtitle;
  const guidedCtaHref = isAuthenticated
    ? "/dashboard"
    : `/?auth=signup&plan=${pricing.entry.planId}`;
  const guidedCtaLabel = isAuthenticated
    ? sharedCopy.actions.openDashboard
    : variant === "landing"
      ? pricing.entry.landingCtaLabel
      : pricing.entry.fullCtaLabel;
  const scaleSurface = getScaleSurface(pricing.scale);

  return (
    <section id="precos" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <span className="oa-eyebrow">
              {variant === "landing" ? pricing.landing.eyebrow : pricing.hero.eyebrow}
            </span>
            <h2 className="mt-5 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-6xl">
              {headline}
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-[var(--oa-muted)]">
              {subtitle}
            </p>
            {variant === "full" ? (
              <p className="mt-4 text-sm text-[var(--oa-muted-soft)]">
                {pricing.hero.valueStatement}
              </p>
            ) : null}
          </div>
        </Reveal>

        <Reveal delayMs={120}>
          <div className="oa-panel mt-10 overflow-hidden px-6 py-6">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)] lg:items-center">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                  {pricing.entry.eyebrow}
                </p>
                <h3 className="mt-2 text-2xl font-semibold text-[var(--oa-ink-strong)] md:text-3xl">
                  {pricing.entry.title}
                </h3>
                <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)] md:text-base">
                  {pricing.entry.subtitle}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {pricing.entry.chips.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1 text-xs font-medium text-[var(--oa-ink)]"
                    >
                      {chip}
                    </span>
                  ))}
                  {pricing.entry.desktopChip ? (
                    <span className="hidden rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1 text-xs font-medium text-[var(--oa-ink)] lg:inline-flex">
                      {pricing.entry.desktopChip}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="rounded-[24px] border border-[rgba(15,23,40,0.08)] bg-white/85 p-5 shadow-[0_18px_44px_rgba(15,23,40,0.06)]">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                  {pricing.entry.price}
                </p>
                <p className="text-sm font-medium text-[var(--oa-ink)]">
                  {pricing.entry.supportTitle}
                </p>
                <p className="mt-2 text-sm text-[var(--oa-muted)]">
                  {pricing.entry.supportSubtitle}
                </p>
                <Link
                  href={guidedCtaHref}
                  data-auth-open={!isAuthenticated ? "signup" : undefined}
                  data-auth-plan={!isAuthenticated ? pricing.entry.planId : undefined}
                  data-auth-source={
                    !isAuthenticated ? `pricing-guided-${variant}` : undefined
                  }
                  data-track-events={
                    isAuthenticated ? "cta_clicked,plan_clicked" : "cta_clicked,plan_clicked,guided_diagnosis_started"
                  }
                  data-track-section="pricing-entry"
                  data-track-cta-name={guidedCtaLabel}
                  data-track-plan-id={pricing.entry.planId}
                  data-track-plan-label={pricing.entry.title}
                  data-track-entry-point={`pricing-guided-${variant}`}
                  data-track-source-section="pricing-entry"
                  data-track-target-path={guidedCtaHref}
                  className="oa-button-primary mt-5 inline-flex w-full items-center justify-center px-5 py-3 text-sm"
                >
                  {guidedCtaLabel}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {recurringPlans.map((plan, index) => {
            const surface = getPlanSurface(plan);

            return (
              <Reveal key={plan.id} delayMs={index * 90}>
                <article
                  className={`h-full rounded-[28px] border p-7 text-left ${surface.articleClassName} ${surface.orderClassName}`}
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
                    {surface.badgeLabel ? (
                      <span className="rounded-full border border-[rgba(34,91,216,0.14)] bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--oa-accent-strong)]">
                        {surface.badgeLabel}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-6">
                    <div className="flex items-end gap-2">
                      <span className="font-[var(--font-landing-display)] text-5xl font-extrabold leading-none tracking-[-0.05em] text-[var(--oa-ink-strong)]">
                        {plan.price}
                      </span>
                      {plan.period ? (
                        <span className="pb-1 text-sm text-[var(--oa-muted)]">
                          {plan.period}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-3 text-sm text-[var(--oa-muted)]">{plan.description}</p>
                  </div>

                  <div className="mt-5 rounded-2xl border border-[var(--oa-border)] bg-white/70 px-4 py-4">
                    <p className="text-sm font-medium text-[var(--oa-ink)]">{plan.gain}</p>
                  </div>

                  <ul className="mt-6 space-y-3 text-sm text-[var(--oa-ink)]">
                    {plan.features.map((feature, featureIndex) => (
                      <li
                        key={feature}
                        className={`${featureIndex > 1 ? "hidden lg:flex" : "flex"} items-start gap-3`}
                      >
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={
                      isAuthenticated
                        ? `/billing/checkout?plan=${plan.id}&source=pricing-${variant}`
                        : `/?auth=signup&plan=${plan.id}`
                    }
                    data-auth-open={!isAuthenticated ? "signup" : undefined}
                    data-auth-plan={!isAuthenticated ? plan.id : undefined}
                    data-auth-source={!isAuthenticated ? `pricing-${plan.id}` : undefined}
                    data-track-events={
                      isAuthenticated ? "plan_clicked" : "plan_clicked,guided_diagnosis_started"
                    }
                    data-track-section="pricing-grid"
                    data-track-plan-id={plan.id}
                    data-track-plan-label={plan.name}
                    data-track-entry-point={`pricing-${plan.id}`}
                    data-track-source-section="pricing-grid"
                    data-track-target-path={
                      isAuthenticated
                        ? `/billing/checkout?plan=${plan.id}&source=pricing-${variant}`
                        : `/?auth=signup&plan=${plan.id}`
                    }
                    className={`mt-7 inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold ${surface.buttonClassName}`}
                  >
                    {plan.ctaLabel}
                  </Link>
                </article>
              </Reveal>
            );
          })}

          <Reveal delayMs={180}>
            <article
              className={`h-full rounded-[28px] border p-7 text-left ${scaleSurface.articleClassName} ${scaleSurface.orderClassName}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                    {pricing.scale.eyebrow}
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                    {pricing.scale.title}
                  </h3>
                </div>
                <span className="rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--oa-accent-strong)]">
                  {scaleSurface.badgeLabel}
                </span>
              </div>

              <div className="mt-6">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                  {pricing.scale.priceLabel}
                </p>
                <p className="mt-3 text-sm text-[var(--oa-muted)]">
                  {pricing.scale.description}
                </p>
              </div>

              <div className="mt-5 rounded-2xl border border-[var(--oa-border)] bg-white/70 px-4 py-4">
                <p className="text-sm font-medium text-[var(--oa-ink)]">{pricing.scale.gain}</p>
              </div>

              <Link
                href={pricing.scale.href}
                data-track-events="plan_clicked"
                data-track-section="pricing-scale"
                data-track-plan-id="scale"
                data-track-plan-label={pricing.scale.title}
                data-track-target-path={pricing.scale.href}
                className={`mt-7 inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold ${scaleSurface.buttonClassName}`}
              >
                {pricing.scale.ctaLabel}
              </Link>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
