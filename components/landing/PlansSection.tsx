import Link from "next/link";
import { headers } from "next/headers";
import Reveal from "@/components/landing/Reveal";
import { getCommercialRequestContext } from "@/lib/billingConfig";
import type { LandingCopy } from "@/lib/copy/landingCopy";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";
import type { SiteLocale } from "@/lib/locale";

type PlansSectionProps = {
  copy: LandingCopy;
  locale: SiteLocale;
  isAuthenticated?: boolean;
};

export default async function PlansSection({
  copy,
  locale,
  isAuthenticated = false,
}: PlansSectionProps) {
  const pricing = getPricingPresentation({
    ...getCommercialRequestContext(await headers()),
    locale,
  });

  const protecao = pricing.plans.find((plan) => plan.id === "protecao");
  const lucro = pricing.plans.find((plan) => plan.id === "lucro");

  const planCards = copy.plans.items.map((item) => {
    if (item.kind === "diagnostico") {
      return {
        ...item,
        price: pricing.entry.price,
        badge: pricing.entry.eyebrow,
      };
    }

    if (item.kind === "protecao" && protecao) {
      return {
        ...item,
        price: protecao.price,
        badge: protecao.badge,
      };
    }

    if (item.kind === "lucro" && lucro) {
      return {
        ...item,
        price: lucro.price,
        badge: lucro.badge,
      };
    }

    return item;
  });

  return (
    <section id="planos" className="relative z-10 px-6 pb-16 pt-20 md:pb-24 md:pt-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] text-[var(--oa-ink-strong)] md:text-5xl">
              {copy.plans.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg text-[var(--oa-muted)]">
              {copy.plans.subtitle}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {planCards.map((plan, index) => {
            const href = isAuthenticated
              ? plan.kind === "diagnostico"
                ? "/dashboard"
                : `/billing/checkout?plan=${plan.kind}&source=plans`
              : plan.href;

            return (
              <Reveal key={plan.kind} delayMs={index * 80}>
                <article
                  className={`h-full rounded-2xl border border-[var(--oa-border)] bg-white/80 p-6 ${plan.featured ? "shadow-[0_16px_44px_rgba(34,91,216,0.12)] ring-1 ring-[var(--oa-accent)]" : "shadow-[0_12px_32px_rgba(15,23,40,0.05)]"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                        {plan.kind === "diagnostico"
                          ? "Primeiro passo"
                          : plan.kind === "protecao"
                            ? "Continuidade"
                            : "Plano principal"}
                      </p>
                      <h3 className="mt-2 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                        {plan.title}
                      </h3>
                    </div>
                    {plan.badge ? (
                      <span className="rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--oa-accent-strong)]">
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>

                  {plan.price ? (
                    <p className="mt-4 text-lg font-semibold text-[var(--oa-ink-strong)]">
                      {plan.price}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm text-[var(--oa-muted)]">{plan.description}</p>

                  <Link
                    href={href}
                    data-auth-open={!isAuthenticated ? "signup" : undefined}
                    data-auth-plan={!isAuthenticated ? plan.kind : undefined}
                    data-auth-source={!isAuthenticated ? `plans-${plan.kind}` : undefined}
                    data-track-events={
                      isAuthenticated ? "plan_clicked" : "plan_clicked,guided_diagnosis_started"
                    }
                    data-track-section="plans-grid"
                    data-track-plan-id={plan.kind}
                    data-track-plan-label={plan.title}
                    data-track-entry-point={`plans-${plan.kind}`}
                    data-track-target-path={href}
                    className="oa-button-primary mt-6 inline-flex w-full items-center justify-center px-5 py-3 text-sm"
                  >
                    {plan.ctaLabel}
                  </Link>
                </article>
              </Reveal>
            );
          })}
        </div>

        <Reveal delayMs={200}>
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-dashed border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-5 py-4 text-sm text-[var(--oa-muted)]">
            <span className="text-[var(--oa-ink-strong)]">{copy.plans.scaleText}</span>
            <Link
              href={copy.plans.scaleHref}
              className="text-[var(--oa-accent-strong)] underline decoration-[var(--oa-accent-strong)] decoration-2 underline-offset-4"
            >
              {secondaryLabel(locale)}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function secondaryLabel(locale: SiteLocale) {
  if (locale === "en") return "Talk to the team";
  if (locale === "es") return "Hablar con el equipo";
  return "Falar com a equipe";
}
