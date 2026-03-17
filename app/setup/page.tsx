import Link from "next/link";
import { cookies } from "next/headers";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import { getJourneyCopy } from "@/lib/copy/journeyCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";

export default async function SetupPage() {
  const cookieStore = await cookies();
  const copy = getJourneyCopy(resolveLocaleFromCookies(cookieStore)).setup;

  return (
    <GuidedFlowShell
      eyebrow={copy.eyebrow}
      contextLabel={copy.title}
      backHref="/"
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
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
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/"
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
