import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { helpCopy } from "@/lib/copy/helpCopy";
import { helpQuickLinks, helpTopics } from "@/lib/site/navigation";

export default function HelpPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">{helpCopy.hero.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            {helpCopy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-300">
            {helpCopy.hero.subtitle}
          </p>

          <p className="mt-8 text-xs uppercase tracking-[0.2em] text-slate-400">
            {helpCopy.sections.quickLinksEyebrow}
          </p>
          <h2 className="mt-2 text-xl font-semibold text-white">{helpCopy.sections.quickLinksTitle}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {helpQuickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-cyan-300/30 hover:bg-cyan-400/10"
              >
                <p className="text-sm font-semibold text-white">{link.label}</p>
                <p className="mt-2 text-sm text-slate-300">{link.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <div className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{helpCopy.sections.productMapEyebrow}</p>
            <div className="mt-4 space-y-4">
              {helpTopics.map((topic) => (
                <article key={topic.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <h2 className="text-lg font-semibold text-white">{topic.title}</h2>
                  <p className="mt-2 text-sm text-slate-300">{topic.description}</p>
                </article>
              ))}
            </div>
          </div>

          <aside className="rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">{helpCopy.sections.recommendedFlowEyebrow}</p>
            <ol className="mt-4 space-y-3 text-sm text-slate-200">
              {helpCopy.recommendedFlow.steps.map((step, index) => (
                <li key={step}>{index + 1}. {step}</li>
              ))}
            </ol>

            <div className="mt-6 rounded-2xl border border-white/10 bg-slate-950/30 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300">
                {helpCopy.sections.returnLoopEyebrow}
              </p>
              <h2 className="mt-2 text-lg font-semibold text-white">
                {helpCopy.sections.returnLoopTitle}
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-slate-200">
                {helpCopy.returnLoop.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                {helpCopy.recommendedFlow.primaryCtaLabel}
              </Link>
              <Link
                href="/onboarding"
                className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
              >
                {helpCopy.recommendedFlow.secondaryCtaLabel}
              </Link>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
