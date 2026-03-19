import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import type {
  LandingProofData,
  LandingResolvedCta,
} from "@/lib/landing/types";

type ProofSectionProps = {
  data: LandingProofData;
  secondaryCta: LandingResolvedCta;
};

export default function ProofSection({
  data,
  secondaryCta,
}: ProofSectionProps) {
  return (
    <section id="prova" className="relative z-10 px-6 py-16 md:py-22">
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

        <Reveal delayMs={120}>
          <div className="mt-8 rounded-[22px] border border-[var(--oa-border)] bg-white/78 p-6 shadow-[0_18px_44px_rgba(15,23,40,0.06)] backdrop-blur">
            <div className="grid gap-4 md:grid-cols-[1fr_0.8fr] md:items-center">
              <div className="space-y-2">
                {data.items.map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                        {item.title}
                      </p>
                      <p className="text-sm text-[var(--oa-ink)]">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-[18px] border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-5">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                  Preview rápido
                </p>

                <ul className="mt-3 space-y-3 text-sm text-[var(--oa-ink-strong)]">
                  {data.items.map((item) => (
                    <li key={item.title} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                      <span className="font-medium">{item.title}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={secondaryCta.href}
                  data-auth-open={
                    secondaryCta.requiresAuthModal
                      ? secondaryCta.authMode
                      : undefined
                  }
                  data-auth-plan={
                    secondaryCta.requiresAuthModal
                      ? secondaryCta.authPlan
                      : undefined
                  }
                  data-auth-source={
                    secondaryCta.requiresAuthModal
                      ? secondaryCta.trackEntryPoint
                      : undefined
                  }
                  data-track-events={secondaryCta.trackEvents}
                  data-track-section={secondaryCta.trackSection}
                  data-track-cta-name={secondaryCta.trackName}
                  data-track-entry-point={secondaryCta.trackEntryPoint}
                  data-track-source-section={secondaryCta.trackSourceSection}
                  data-track-target-path={secondaryCta.trackTargetPath}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--oa-accent-strong)] underline decoration-[var(--oa-accent-strong)] decoration-2 underline-offset-4"
                >
                  {data.secondaryCtaLabel}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}