import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";
import type { SharedCopy } from "@/lib/copy/sharedCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";

type FinalCtaSectionProps = {
  isAuthenticated?: boolean;
  copy: LandingCopy;
  publicSharedCopy?: SharedCopy;
};

export default function FinalCtaSection({
  isAuthenticated = false,
  copy,
  publicSharedCopy = sharedCopy,
}: FinalCtaSectionProps) {
  const finalCta = copy.finalCta;
  const primaryHref = isAuthenticated ? "/dashboard" : "/?auth=signup";
  const primaryLabel = isAuthenticated ? publicSharedCopy.actions.openDashboard : finalCta.primaryCtaLabel;

  return (
    <section className="relative z-10 px-6 py-28">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="oa-panel-accent mx-auto max-w-3xl overflow-hidden px-8 py-14 text-center sm:px-14">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-5xl">
              {finalCta.titleLines[0]}
              <br />
              {finalCta.titleLines[1]}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-[var(--oa-muted)]">
              {finalCta.subtitle}
            </p>

            <Link
              href={primaryHref}
              data-auth-open={!isAuthenticated ? "signup" : undefined}
              data-auth-source={!isAuthenticated ? "final-cta" : undefined}
              data-track-events={
                isAuthenticated ? "cta_clicked" : "cta_clicked,guided_diagnosis_started"
              }
              data-track-section="final-cta"
              data-track-cta-name={finalCta.primaryCtaLabel}
              data-track-entry-point="final-cta"
              data-track-source-section="final-cta"
              data-track-target-path={primaryHref}
              className="oa-button-primary mt-8 px-8 py-3.5 text-base"
            >
              {primaryLabel}
              <span aria-hidden="true">&rarr;</span>
            </Link>

            <p className="mt-5 text-xs text-[var(--oa-muted-soft)]">
              {finalCta.note}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
