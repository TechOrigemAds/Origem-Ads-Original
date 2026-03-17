import Link from "next/link";
import { cookies } from "next/headers";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getJourneyCopy } from "@/lib/copy/journeyCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";
import { getInsightContext } from "@/lib/onboarding/insight-context";

export default async function AnalyzingPage() {
  const cookieStore = await cookies();
  const locale = resolveLocaleFromCookies(cookieStore);
  const copy = getJourneyCopy(locale).analyzing;
  const sharedCopy = getSharedCopy(locale);
  const context = await getInsightContext();
  const hasRealSignals = context.source !== "heuristic";

  return (
    <GuidedFlowShell
      eyebrow={copy.eyebrow}
      contextLabel={copy.title}
      backHref="/connect-ads"
      backLabel={sharedCopy.actions.back}
      exitLabel={sharedCopy.actions.openDashboard}
      currentLocale={locale}
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <PublicPageInstrumentation
        page="/analyzing"
        section="guided-flow"
        locale={locale}
        guidedStep={{ name: "analyzing", order: 3 }}
      />
      <div className="oa-container-guided">
        <section className="oa-panel mx-auto max-w-3xl px-8 py-10">
          <p className="oa-eyebrow">{copy.eyebrow}</p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)]">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">{copy.subtitle}</p>

          <div className="mt-7 space-y-3">
            {copy.steps.map((step) => (
              <div key={step} className="flex items-start gap-3 text-sm text-[var(--oa-ink)]">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                <span>{step}</span>
              </div>
            ))}
          </div>

          <div className="mt-7 rounded-2xl border border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-accent-strong)]">
              {hasRealSignals ? copy.readyTitle : copy.waitingTitle}
            </p>
            <p className="mt-2 text-sm text-[var(--oa-ink)]">
              {hasRealSignals ? copy.readyBody : copy.waitingBody}
            </p>
          </div>

          <div className="mt-8 flex flex-col items-start gap-4">
            <Link
              href="/preview"
              data-track-events="cta_clicked"
              data-track-section="analyzing-primary"
              data-track-cta-name={copy.primaryCtaLabel}
              data-track-target-path="/preview"
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/connect-ads"
              data-track-events="cta_clicked"
              data-track-section="analyzing-secondary"
              data-track-cta-name={copy.secondaryCtaLabel}
              data-track-target-path="/connect-ads"
              className="text-sm text-[var(--oa-muted)] underline-offset-4 hover:text-[var(--oa-ink-strong)] hover:underline"
            >
              {copy.secondaryCtaLabel}
            </Link>
          </div>
        </section>
      </div>
    </GuidedFlowShell>
  );
}
