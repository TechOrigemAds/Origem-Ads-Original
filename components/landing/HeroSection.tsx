import Link from "next/link";
import LandingDashboardMockup from "@/components/landing/LandingDashboardMockup";
import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";
import type { SharedCopy } from "@/lib/copy/sharedCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";

type HeroSectionProps = {
  isAuthenticated?: boolean;
  copy: LandingCopy;
  publicSharedCopy?: SharedCopy;
};

export default function HeroSection({
  isAuthenticated = false,
  copy,
  publicSharedCopy = sharedCopy,
}: HeroSectionProps) {
  const hero = copy.hero;
  const primaryHref = isAuthenticated ? "/dashboard" : "/?auth=signup";
  const primaryLabel = isAuthenticated ? publicSharedCopy.actions.openDashboard : hero.primaryCtaLabel;

  return (
    <section className="relative z-10 overflow-x-clip px-6 pb-20 pt-24 md:pt-28">
      <div className="oa-container-marketing">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] lg:items-center lg:gap-14 xl:gap-16">
          <div className="max-w-xl">
            <Reveal>
              <p className="oa-eyebrow">{hero.eyebrow}</p>
            </Reveal>

            <Reveal delayMs={80}>
              <h1 className="mt-6 font-[var(--font-landing-display)] text-[clamp(3.2rem,7vw,6.6rem)] font-extrabold leading-[0.96] tracking-[-0.055em] text-[var(--oa-ink-strong)]">
                {hero.titleLines[0]}
                <br />
                {hero.titleLines[1]}
                <br />
                <span className="text-[var(--oa-accent-strong)]">{hero.titleLines[2]}</span>
              </h1>
            </Reveal>

            <Reveal delayMs={150}>
              <p className="mt-6 max-w-lg text-base leading-relaxed text-[var(--oa-muted)] md:text-lg">
                {hero.subtitle}
              </p>
            </Reveal>

            <Reveal delayMs={220}>
              <div className="mt-8">
                <Link
                  href={primaryHref}
                  data-auth-open={!isAuthenticated ? "signup" : undefined}
                  data-auth-source={!isAuthenticated ? "hero-primary" : undefined}
                  data-track-events={
                    isAuthenticated ? "cta_clicked" : "cta_clicked,guided_diagnosis_started"
                  }
                  data-track-section="hero"
                  data-track-cta-name={hero.primaryCtaLabel}
                  data-track-entry-point="hero-primary"
                  data-track-source-section="hero"
                  data-track-target-path={primaryHref}
                  className="oa-button-primary px-7 py-3.5 text-base"
                >
                  {primaryLabel}
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </Reveal>

            <Reveal delayMs={260}>
              <p className="mt-4 text-sm text-[var(--oa-muted-soft)]">
                {hero.supportingNote}
              </p>
            </Reveal>
          </div>

          <Reveal delayMs={180} className="w-full">
            <div className="mx-auto flex w-full max-w-[760px] justify-center lg:mr-0 lg:max-w-[720px] lg:justify-end xl:max-w-[780px]">
              <LandingDashboardMockup copy={copy} />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
