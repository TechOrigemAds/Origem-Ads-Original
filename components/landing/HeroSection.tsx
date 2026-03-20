import Link from "next/link";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function HeroSection() {
  const hero = landingCopy.hero;

  return (
    <section className="relative overflow-hidden px-6 py-20 lg:py-28">
      <div className="mx-auto max-w-5xl text-center">

        {/* Eyebrow */}
        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
          {hero.eyebrow}
        </p>

        {/* Title */}
        <h1 className="mt-4 text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
          {hero.titleLines.map((line, i) => (
            <span key={i} className="block">
              {line}
            </span>
          ))}
        </h1>

        {/* Subtitle */}
        <p className="mx-auto mt-6 max-w-2xl text-base text-slate-300 sm:text-lg">
          {hero.subtitle}
        </p>

        {/* CTA */}
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">

          {/* Primary CTA */}
          <button
            type="button"
            data-auth-open="signup"
            data-auth-plan="protecao"
            data-auth-source="hero"
            className="rounded-lg bg-cyan-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
          >
            {hero.primaryCtaLabel}
          </button>

          {/* Secondary CTA */}
          <Link
            href="#como-funciona"
            className="text-sm font-medium text-slate-300 underline-offset-4 hover:underline"
          >
            {hero.secondaryCtaLabel}
          </Link>
        </div>

        {/* Microcopy */}
        <p className="mt-4 text-xs text-slate-500 max-w-md mx-auto">
          {hero.microcopy}
        </p>

        {/* Preview (Semáforo leve, sem exagero) */}
        <div className="mt-12 grid gap-4 sm:grid-cols-3 text-left">
          {hero.previewItems.map((item, i) => (
            <div
              key={i}
              className="rounded-lg border border-white/10 bg-white/5 p-4"
            >
              <p className="text-xs text-slate-400">{item.label}</p>
              <p className="mt-1 text-lg font-semibold text-white">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}