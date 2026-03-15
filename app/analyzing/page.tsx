import Link from "next/link";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import { journeyCopy } from "@/lib/copy/journeyCopy";
import { getInsightContext } from "@/lib/onboarding/insight-context";

export default async function AnalyzingPage() {
  const copy = journeyCopy.analyzing;
  const context = await getInsightContext();
  const hasRealSignals = context.source !== "heuristic";

  return (
    <GuidedFlowShell
      eyebrow={copy.eyebrow}
      contextLabel={copy.title}
      backHref="/connect-ads"
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="oa-container-guided">
        <section className="oa-panel px-8 py-10">
          <p className="oa-eyebrow">
            {copy.eyebrow}
          </p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)]">{copy.title}</h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">{copy.subtitle}</p>

          <div className="mt-8 overflow-hidden rounded-full bg-[rgba(23,32,51,0.08)]">
            <div className="h-2 w-full rounded-full bg-[linear-gradient(90deg,#1f6feb,#0f766e)]" />
          </div>

          <div className="oa-panel-soft mt-8 grid gap-4 p-5 md:grid-cols-3">
            {copy.steps.map((step, index) => (
              <div key={step}>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                  {index + 1}
                </p>
                <p className="mt-2 text-sm text-[var(--oa-ink)]">{step}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-accent-strong)]">
              {hasRealSignals ? copy.readyTitle : copy.waitingTitle}
            </p>
            <p className="mt-2 text-sm text-[var(--oa-ink)]">
              {hasRealSignals ? copy.readyBody : copy.waitingBody}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/preview"
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/connect-ads"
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
