import Link from "next/link";
import { cookies } from "next/headers";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getPreviewCopy } from "@/lib/copy/previewCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";
import { getInsightContext } from "@/lib/onboarding/insight-context";

export default async function PreviewPage() {
  const cookieStore = await cookies();
  const locale = resolveLocaleFromCookies(cookieStore);
  const copy = getPreviewCopy(locale);
  const sharedCopy = getSharedCopy(locale);
  const context = await getInsightContext();
  const primaryDecision = context.decisions[0] ?? null;

  return (
    <GuidedFlowShell
      eyebrow={copy.hero.eyebrow}
      contextLabel={copy.hero.title}
      backHref="/analyzing"
      backLabel={sharedCopy.actions.back}
      exitLabel={sharedCopy.actions.openDashboard}
      currentLocale={locale}
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <PublicPageInstrumentation page="/preview" section="preview" locale={locale} />
      <div className="oa-container-guided">
        <section className="oa-panel px-8 py-10">
          <p className="oa-eyebrow">{copy.hero.eyebrow}</p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
            {copy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-[var(--oa-muted)]">
            {copy.hero.subtitle}
          </p>

          <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(250px,0.75fr)]">
            <div className="space-y-4 rounded-3xl border border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.06)] p-5">
              <div className="rounded-2xl border border-[var(--oa-border)] bg-white p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                  {copy.labels.observed}
                </p>
                <p className="mt-2 text-lg font-medium text-[var(--oa-ink-strong)]">{context.headline}</p>
              </div>

              <div className="rounded-2xl border border-[var(--oa-border)] bg-white p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                  {copy.labels.meaning}
                </p>
                <p className="mt-2 text-sm text-[var(--oa-muted)]">{context.summary}</p>
              </div>

              <div className="rounded-2xl border border-[rgba(183,110,23,0.16)] bg-[var(--oa-warning-soft)] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[#8a4b0f]">
                  {copy.labels.nextAction}
                </p>
                <p className="mt-2 text-sm text-[var(--oa-ink-strong)]">
                  {primaryDecision?.reason ?? context.nextAction}
                </p>
              </div>
            </div>

            <aside className="oa-panel-soft p-5">
              <p className="text-sm font-semibold text-[var(--oa-ink-strong)]">
                {copy.labels.lockedTitle}
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[var(--oa-muted)]">
                {copy.lockedItems.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/paywall?entry=preview"
                  data-track-events="cta_clicked"
                  data-track-section="preview-primary"
                  data-track-cta-name={copy.primaryCtaLabel}
                  data-track-target-path="/paywall?entry=preview"
                  className="oa-button-primary rounded-2xl px-4 py-3 text-center text-sm"
                >
                  {copy.primaryCtaLabel}
                </Link>
                <Link
                  href="/connect-ads"
                  data-track-events="cta_clicked"
                  data-track-section="preview-secondary"
                  data-track-cta-name={copy.secondaryCtaLabel}
                  data-track-target-path="/connect-ads"
                  className="text-center text-sm text-[var(--oa-muted)] underline-offset-4 hover:text-[var(--oa-ink-strong)] hover:underline"
                >
                  {copy.secondaryCtaLabel}
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </GuidedFlowShell>
  );
}
