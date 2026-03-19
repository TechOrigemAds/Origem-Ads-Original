import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import type {
  LandingPlansData,
  LandingResolvedCta,
  LandingScaleData,
} from "@/lib/landing/types";

type PlansSectionProps = {
  data: LandingPlansData;
  scale: LandingScaleData;
  resolvedCtas: {
    protecao: LandingResolvedCta;
    lucro: LandingResolvedCta;
    scale: LandingResolvedCta;
  };
};

export default function PlansSection({
  data,
  scale,
  resolvedCtas,
}: PlansSectionProps) {
  return (
    <section
      id="planos"
      className="relative z-10 px-6 pb-16 pt-20 md:pb-24 md:pt-24"
    >
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] text-[var(--oa-ink-strong)] md:text-5xl">
              {data.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg text-[var(--oa-muted)]">
              {data.subtitle}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {data.cards.map((plan, index) => {
            const cta =
              plan.id === "lucro" ? resolvedCtas.lucro : resolvedCtas.protecao;

            return (
              <Reveal key={plan.id} delayMs={index * 80}>
                <article
                  className={`h-full rounded-2xl border border-[var(--oa-border)] bg-white/80 p-6 ${
                    plan.featured
                      ? "shadow-[0_16px_44px_rgba(34,91,216,0.12)] ring-1 ring-[var(--oa-accent)]"
                      : "shadow-[0_12px_32px_rgba(15,23,40,0.05)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                        {plan.id === "lucro"
                          ? "Plano principal"
                          : "Protecao de verba"}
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

                  {plan.priceLabel ? (
                    <p className="mt-4 text-lg font-semibold text-[var(--oa-ink-strong)]">
                      {plan.priceLabel}
                    </p>
                  ) : null}

                  <p className="mt-2 text-sm text-[var(--oa-muted)]">
                    {plan.description}
                  </p>

                  {plan.bullets && plan.bullets.length > 0 ? (
                    <ul className="mt-4 space-y-2 text-sm text-[var(--oa-ink)]">
                      {plan.bullets.slice(0, 2).map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2">
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {plan.finePrint ? (
                    <p className="mt-3 text-xs text-[var(--oa-muted-soft)]">
                      {plan.finePrint}
                    </p>
                  ) : null}

                  <Link
                    href={cta.href}
                    data-auth-open={
                      cta.requiresAuthModal ? cta.authMode : undefined
                    }
                    data-auth-plan={
                      cta.requiresAuthModal ? cta.authPlan : undefined
                    }
                    data-auth-source={
                      cta.requiresAuthModal ? cta.trackEntryPoint : undefined
                    }
                    data-track-events={cta.trackEvents}
                    data-track-section={cta.trackSection}
                    data-track-cta-name={cta.trackName}
                    data-track-plan-id={plan.id}
                    data-track-plan-label={plan.title}
                    data-track-entry-point={cta.trackEntryPoint}
                    data-track-source-section={cta.trackSourceSection}
                    data-track-target-path={cta.trackTargetPath}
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
            <span className="text-[var(--oa-ink-strong)]">{scale.text}</span>

            <Link
              href={resolvedCtas.scale.href}
              data-auth-open={
                resolvedCtas.scale.requiresAuthModal
                  ? resolvedCtas.scale.authMode
                  : undefined
              }
              data-auth-plan={
                resolvedCtas.scale.requiresAuthModal
                  ? resolvedCtas.scale.authPlan
                  : undefined
              }
              data-auth-source={
                resolvedCtas.scale.requiresAuthModal
                  ? resolvedCtas.scale.trackEntryPoint
                  : undefined
              }
              data-track-events={resolvedCtas.scale.trackEvents}
              data-track-section={resolvedCtas.scale.trackSection}
              data-track-cta-name={resolvedCtas.scale.trackName}
              data-track-entry-point={resolvedCtas.scale.trackEntryPoint}
              data-track-source-section={resolvedCtas.scale.trackSourceSection}
              data-track-target-path={resolvedCtas.scale.trackTargetPath}
              className="text-[var(--oa-accent-strong)] underline decoration-[var(--oa-accent-strong)] decoration-2 underline-offset-4"
            >
              {scale.ctaLabel}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}