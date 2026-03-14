import Link from "next/link";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function LandingDashboardMockup() {
  const mockup = landingCopy.mockup;

  return (
    <div className="w-full max-w-[920px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0a1228]/92 shadow-[0_0_0_1px_rgba(59,130,246,0.12),0_40px_80px_rgba(0,0,0,0.6),0_0_120px_rgba(59,130,246,0.1)]">
      <div className="border-b border-white/10 bg-white/5 px-6 py-4">
        <p className="text-xs uppercase tracking-[0.18em] text-cyan-200">{mockup.eyebrow}</p>
        <h2 className="mt-2 font-[var(--font-landing-display)] text-2xl font-bold text-white md:text-3xl">
          {mockup.title}
        </h2>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
        <div className="space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-5">
          <div>
            <p className="text-sm leading-relaxed text-slate-100">{mockup.insight}</p>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.14em] text-slate-400">
                <span>{mockup.highLabel}</span>
                <span>alto</span>
              </div>
              <div className="h-3 rounded-full bg-white/10">
                <div className="h-3 w-[84%] rounded-full bg-gradient-to-r from-blue-500 to-cyan-300" />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.14em] text-slate-400">
                <span>{mockup.lowLabel}</span>
                <span>baixo</span>
              </div>
              <div className="h-3 rounded-full bg-white/10">
                <div className="h-3 w-[28%] rounded-full bg-gradient-to-r from-amber-400 to-rose-400" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-sm text-amber-50">
            {mockup.interpretation}
          </div>
        </div>

        <aside className="rounded-3xl border border-white/10 bg-slate-950/55 p-5">
          <p className="text-sm font-semibold text-white">{mockup.question}</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-300">
            {mockup.lockedItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-0.5 text-cyan-300">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/?auth=signup"
            data-auth-open="signup"
            data-auth-source="hero-preview-card"
            className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-200"
          >
            {mockup.ctaLabel}
          </Link>
        </aside>
      </div>
    </div>
  );
}