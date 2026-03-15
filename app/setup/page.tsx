import Link from "next/link";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import { journeyCopy } from "@/lib/copy/journeyCopy";

export default function SetupPage() {
  const copy = journeyCopy.setup;

  return (
    <GuidedFlowShell
      eyebrow={copy.eyebrow}
      contextLabel={copy.title}
      backHref="/"
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="oa-container-guided">
        <section className="oa-panel px-8 py-10">
          <p className="oa-eyebrow">{copy.eyebrow}</p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">{copy.title}</h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">{copy.subtitle}</p>

          <div className="mt-6 overflow-hidden rounded-full bg-[rgba(23,32,51,0.08)]">
            <div className="h-2 w-1/3 rounded-full bg-[linear-gradient(90deg,#1f6feb,#0f766e)]" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {copy.points.map((item, index) => (
              <div key={item} className="oa-panel-soft p-5">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">0{index + 1}</p>
                <p className="mt-3 text-sm text-[var(--oa-ink)]">{item}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/connect-ads"
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/"
              className="oa-button-secondary px-4 py-2 text-sm"
            >
              {copy.secondaryCtaLabel}
            </Link>
          </div>
        </section>
      </div>
    </GuidedFlowShell>
  );
}
