import Link from "next/link";
import { cookies } from "next/headers";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getJourneyCopy } from "@/lib/copy/journeyCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";

export default async function SetupPage() {
  const cookieStore = await cookies();
  const locale = resolveLocaleFromCookies(cookieStore);
  const copy = getJourneyCopy(locale).setup;
  const sharedCopy = getSharedCopy(locale);

  return (
    <GuidedFlowShell
      eyebrow={copy.eyebrow}
      contextLabel={copy.title}
      backHref="/"
      backLabel={sharedCopy.actions.back}
      exitLabel={sharedCopy.actions.openDashboard}
      currentLocale={locale}
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <PublicPageInstrumentation
        page="/setup"
        section="guided-flow"
        locale={locale}
        guidedStep={{ name: "setup", order: 1 }}
      />
      <div className="oa-container-guided">
        <section className="oa-panel mx-auto max-w-3xl px-8 py-10">
          <p className="oa-eyebrow">{copy.eyebrow}</p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-xl text-sm text-[var(--oa-muted)]">
            {copy.subtitle}
          </p>

          <div className="mt-7 space-y-3">
            {copy.points.map((item) => (
              <div key={item} className="flex items-start gap-3 text-sm text-[var(--oa-ink)]">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col items-start gap-4">
            <Link
              href="/connect-ads"
              data-track-events="cta_clicked"
              data-track-section="setup-primary"
              data-track-cta-name={copy.primaryCtaLabel}
              data-track-target-path="/connect-ads"
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/"
              data-track-events="cta_clicked"
              data-track-section="setup-secondary"
              data-track-cta-name={copy.secondaryCtaLabel}
              data-track-target-path="/"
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
