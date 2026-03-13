import { headers } from "next/headers";
import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";

export default async function PricingPage() {
  const requestHeaders = await headers();
  const pricing = getPricingPresentation({
    countryCode:
      requestHeaders.get("x-vercel-ip-country") ??
      requestHeaders.get("cf-ipcountry") ??
      requestHeaders.get("x-country-code"),
    acceptLanguage: requestHeaders.get("accept-language"),
  });

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">{pricing.hero.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            {pricing.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-300">
            {pricing.hero.subtitle}
          </p>
          <p className="mt-4 max-w-3xl rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100">
            {pricing.hero.valueStatement}
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
            {pricing.hero.regionNote}
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {pricing.plans.map((plan) => (
              <article
                key={plan.name}
                className={`rounded-3xl border p-6 shadow-[0_20px_60px_rgba(2,6,23,0.25)] ${plan.className}`}
              >
                {plan.badge ? (
                  <p className="inline-flex rounded-full bg-cyan-400/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan-100">
                    {plan.badge}
                  </p>
                ) : null}
                <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.15em] text-cyan-200">
                  {plan.role}
                </p>
                <h2 className="text-2xl font-semibold text-white">{plan.name}</h2>
                <p className="mt-2 text-sm text-slate-300">{plan.description}</p>
                <p className="mt-4 rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm text-slate-100">
                  {plan.gain}
                </p>
                <div className="mt-6 flex items-end gap-2">
                  <span className="text-5xl font-semibold text-white">{plan.price}</span>
                  {plan.period ? <span className="pb-1 text-sm text-slate-400">{plan.period}</span> : null}
                </div>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {plan.features.map((feature) => (
                    <li key={feature} className="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                      {feature}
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
                    {pricing.shortcuts.helpCtaLabel}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{pricing.shortcuts.eyebrow}</p>
              <h2 className="mt-2 text-xl font-semibold text-white">{pricing.shortcuts.title}</h2>
              <p className="mt-2 text-sm text-slate-300">{pricing.shortcuts.subtitle}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
              >
                {pricing.shortcuts.signupCtaLabel}
              </Link>
              <Link
                href="/dashboard"
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950"
              >
                {pricing.shortcuts.dashboardCtaLabel}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
