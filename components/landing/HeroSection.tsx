import Link from "next/link";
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
  const primaryHref = isAuthenticated ? "/dashboard" : "/signup";
  const primaryLabel = hero.primaryCtaLabel;

  return (
    <section id="hero" className="relative z-10 overflow-x-clip px-6 pb-20 pt-24 md:pt-28">
      <div className="oa-container-marketing">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-14 xl:gap-16">
          <div className="max-w-2xl">
            <Reveal>
              <p className="oa-eyebrow">{hero.eyebrow}</p>
            </Reveal>

            <Reveal delayMs={80}>
              <h1 className="mt-5 font-[var(--font-landing-display)] text-[clamp(2.9rem,6vw,5.4rem)] font-extrabold leading-[0.98] tracking-[-0.06em] text-[var(--oa-ink-strong)]">
                {hero.title}
              </h1>
            </Reveal>

            <Reveal delayMs={150}>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--oa-muted)] md:text-lg">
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
                </Link>
              </div>
            </Reveal>

            <Reveal delayMs={260}>
              <p className="mt-4 text-sm text-[var(--oa-muted-soft)]">
                {hero.microcopy}
              </p>
            </Reveal>
          </div>

          <Reveal delayMs={180} className="w-full">
            <div className="mx-auto w-full max-w-[700px] rounded-[26px] border border-[var(--oa-border)] bg-white/80 p-6 shadow-[0_26px_60px_rgba(15,23,40,0.08)] backdrop-blur md:p-7">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                Preview
              </p>

              <div className="mt-6 space-y-4">
                {hero.previewItems.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-3"
                  >
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                        {item.label}
                      </p>
                      <p className="text-lg font-semibold text-[var(--oa-ink-strong)]">
                        {item.value}
                      </p>
                    </div>
                    <p className="max-w-[200px] text-sm text-[var(--oa-muted)]">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
