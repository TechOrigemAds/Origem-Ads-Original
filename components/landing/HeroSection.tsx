import Link from "next/link";
import LandingDashboardMockup from "@/components/landing/LandingDashboardMockup";
import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function HeroSection() {
  const hero = landingCopy.hero;

  return (
    <section className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 pb-16 pt-32 text-center">
      <Reveal>
        <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs text-blue-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          {hero.eyebrow}
        </div>
      </Reveal>

      <Reveal delayMs={80}>
        <h1 className="mx-auto max-w-4xl font-[var(--font-landing-display)] text-5xl font-extrabold leading-[1.06] tracking-[-0.04em] text-slate-100 md:text-7xl">
          {hero.titleLines[0]}
          <br />
          <span className="text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
            {hero.titleLines[1]}
          </span>
          {hero.titleLines[2] ? (
            <>
              <br />
              {hero.titleLines[2]}
            </>
          ) : null}
        </h1>
      </Reveal>

      <Reveal delayMs={150}>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 md:text-xl">
          {hero.subtitle}
        </p>
      </Reveal>

      <Reveal delayMs={220}>
        <div className="mb-12 mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/?auth=signup"
            data-auth-open="signup"
            data-auth-source="hero-primary"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 px-7 py-3.5 text-base font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(59,130,246,0.45)]"
          >
            {hero.primaryCtaLabel}
            <span aria-hidden="true">&rarr;</span>
          </Link>

          <Link
            href="/primeiro-link"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/0 px-7 py-3.5 text-base font-medium text-slate-100 transition-all hover:border-blue-300/40 hover:bg-white/5"
          >
            {hero.secondaryCtaLabel}
          </Link>
        </div>
      </Reveal>

      <Reveal delayMs={280} className="w-full">
        <div className="mx-auto flex justify-center">
          <LandingDashboardMockup />
        </div>
      </Reveal>
    </section>
  );
}
