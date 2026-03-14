import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { paywallCopy } from "@/lib/copy/paywallCopy";

export default function PaywallPage() {
  const copy = paywallCopy;

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
            {copy.hero.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            {copy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-300">
            {copy.hero.subtitle}
          </p>

          <div className="mt-6 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-cyan-200">
              {copy.note.title}
            </p>
            <p className="mt-2 text-sm text-slate-100">{copy.note.body}</p>
          </div>

          <ul className="mt-8 space-y-3 rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-100">
            {copy.bullets.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cyan-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/dashboard?entry=preview"
              className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-950"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/preview"
              className="rounded-xl border border-white/20 px-4 py-3 text-sm text-white"
            >
              {copy.secondaryCtaLabel}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
