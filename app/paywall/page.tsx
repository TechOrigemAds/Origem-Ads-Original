import Link from "next/link";
import { cookies } from "next/headers";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getPaywallCopy } from "@/lib/copy/paywallCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";

export default async function PaywallPage() {
  const cookieStore = await cookies();
  const locale = resolveLocaleFromCookies(cookieStore);
  const copy = getPaywallCopy(locale);
  const sharedCopy = getSharedCopy(locale);

  return (
    <GuidedFlowShell
      eyebrow={copy.hero.eyebrow}
      contextLabel={copy.hero.title}
      backHref="/preview"
      backLabel={sharedCopy.actions.back}
      exitLabel={sharedCopy.actions.openDashboard}
      currentLocale={locale}
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <PublicPageInstrumentation page="/paywall" section="paywall" locale={locale} />
      <div className="oa-container-guided max-w-4xl">
        <section className="oa-panel px-8 py-10">
          <p className="oa-eyebrow">{copy.hero.eyebrow}</p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
            {copy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-[var(--oa-muted)]">
            {copy.hero.subtitle}
          </p>

          <div className="mt-6 rounded-2xl border border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-accent-strong)]">
              {copy.note.title}
            </p>
            <p className="mt-2 text-sm text-[var(--oa-ink)]">{copy.note.body}</p>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {copy.bullets.map((item) => (
              <div
                key={item}
                className="oa-panel-soft p-4 text-sm text-[var(--oa-ink)]"
              >
                {item}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col items-start gap-4">
            <Link
              href="/dashboard?entry=preview"
              data-track-events="cta_clicked"
              data-track-section="paywall-primary"
              data-track-cta-name={copy.primaryCtaLabel}
              data-track-target-path="/dashboard?entry=preview"
              className="oa-button-primary rounded-2xl px-4 py-3 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/preview"
              data-track-events="cta_clicked"
              data-track-section="paywall-secondary"
              data-track-cta-name={copy.secondaryCtaLabel}
              data-track-target-path="/preview"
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
