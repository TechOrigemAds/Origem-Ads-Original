import type { LandingCopy } from "@/lib/copy/landingCopy";

type LandingDashboardMockupProps = {
  copy: LandingCopy;
};

export default function LandingDashboardMockup({ copy }: LandingDashboardMockupProps) {
  const mockup = copy.mockup;

  return (
    <div className="w-full max-w-[780px] overflow-hidden rounded-[28px] border border-[var(--oa-border)] bg-[rgba(255,255,255,0.92)] shadow-[0_34px_80px_rgba(15,23,40,0.14)]">
      <div className="border-b border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-5 py-4 sm:px-6 sm:py-5">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--oa-accent-strong)]">
          {mockup.eyebrow}
        </p>
        <h2 className="mt-2 font-[var(--font-landing-display)] text-xl font-bold text-[var(--oa-ink-strong)] sm:text-2xl md:text-[2rem]">
          {mockup.title}
        </h2>
      </div>

      <div className="grid gap-5 p-4 sm:gap-6 sm:p-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(220px,0.92fr)]">
        <div className="space-y-5 rounded-3xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-4 sm:p-5">
          <p className="text-sm leading-relaxed text-[var(--oa-ink-strong)]">
            {mockup.insight}
          </p>

          <div className="space-y-3 rounded-2xl border border-[var(--oa-border)] bg-white p-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                <span>{mockup.highLabel}</span>
                <span>alto</span>
              </div>
              <div className="h-3 rounded-full bg-[rgba(23,32,51,0.08)]">
                <div className="h-3 w-[84%] rounded-full bg-gradient-to-r from-[#1f6feb] to-[#3b82f6]" />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                <span>{mockup.lowLabel}</span>
                <span>baixo</span>
              </div>
              <div className="h-3 rounded-full bg-[rgba(23,32,51,0.08)]">
                <div className="h-3 w-[28%] rounded-full bg-gradient-to-r from-amber-400 to-rose-400" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[rgba(183,110,23,0.16)] bg-[var(--oa-warning-soft)] p-4 text-sm text-[#8a4b0f]">
            {mockup.interpretation}
          </div>
        </div>

        <aside className="rounded-3xl border border-[var(--oa-border)] bg-white p-4 sm:p-5">
          <p className="text-sm font-semibold text-[var(--oa-ink-strong)]">
            {mockup.question}
          </p>
          <ul className="mt-4 space-y-2 text-sm text-[var(--oa-muted)]">
            {mockup.lockedItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-2xl border border-dashed border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] px-4 py-4 text-sm text-[var(--oa-muted)]">
            {mockup.footerNote}
          </div>
        </aside>
      </div>
    </div>
  );
}
