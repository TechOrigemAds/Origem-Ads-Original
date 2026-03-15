import Link from "next/link";
import GuidedFlowShell from "@/components/shells/GuidedFlowShell";
import { paywallCopy } from "@/lib/copy/paywallCopy";

export default function PaywallPage() {
  const copy = paywallCopy;

  return (
    <GuidedFlowShell
      eyebrow={copy.hero.eyebrow}
      contextLabel={copy.hero.title}
      backHref="/preview"
      contentClassName="px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="oa-container-guided max-w-4xl">
        <section className="oa-panel px-8 py-10">
          <p className="oa-eyebrow">
            {copy.hero.eyebrow}
          </p>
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

          <ul className="mt-8 space-y-3 rounded-3xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-5 text-sm text-[var(--oa-ink)]">
            {copy.bullets.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/dashboard?entry=preview"
              className="oa-button-primary rounded-2xl px-4 py-3 text-sm"
            >
              {copy.primaryCtaLabel}
            </Link>
            <Link
              href="/preview"
              className="oa-button-secondary rounded-2xl px-4 py-3 text-sm"
            >
              {copy.secondaryCtaLabel}
            </Link>
          </div>
        </section>
      </div>
    </GuidedFlowShell>
  );
}
