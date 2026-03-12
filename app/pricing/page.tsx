import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { pricingCopy } from "@/lib/copy/pricingCopy";

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">{pricingCopy.hero.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            {pricingCopy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-300">
            {pricingCopy.hero.subtitle}
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {pricingCopy.plans.map((plan) => (
              <article
                key={plan.name}
                className={`rounded-3xl border p-6 shadow-[0_20px_60px_rgba(2,6,23,0.25)] ${plan.className}`}
              >
                <h2 className="text-2xl font-semibold text-white">{plan.name}</h2>
                <p className="mt-2 text-sm text-slate-300">{plan.description}</p>
                <div className="mt-6 flex items-end gap-2">
                  <span className="text-5xl font-semibold text-white">{plan.price}</span>
                  <span className="pb-1 text-sm text-slate-400">{plan.period}</span>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {plan.bullets.map((bullet) => (
                    <li key={bullet} className="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                      {bullet}
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href={plan.href}
                    className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                  >
                    {plan.ctaLabel}
                  </Link>
                  <Link
                    href="/help"
                    className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
                  >
                    {pricingCopy.shortcuts.helpCtaLabel}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{pricingCopy.shortcuts.eyebrow}</p>
              <h2 className="mt-2 text-xl font-semibold text-white">{pricingCopy.shortcuts.title}</h2>
              <p className="mt-2 text-sm text-slate-300">{pricingCopy.shortcuts.subtitle}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/setup"
                className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
              >
                {pricingCopy.shortcuts.activationCtaLabel}
              </Link>
              <Link
                href="/dashboard"
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950"
              >
                {pricingCopy.shortcuts.dashboardCtaLabel}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
