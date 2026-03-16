import Link from "next/link";
import MarketingShell from "@/components/shells/MarketingShell";
import { helpCopy } from "@/lib/copy/helpCopy";
import { helpQuickLinks } from "@/lib/site/navigation";

export default function HelpPage() {
  const supportLinks = {
    connection: helpQuickLinks.filter((link) =>
      ["/connect-ads", "/dashboard/ads", "/setup"].includes(link.href)
    ),
    reading: helpQuickLinks.filter((link) =>
      ["/preview", "/dashboard"].includes(link.href)
    ),
    billing: helpQuickLinks.filter((link) => link.href === "/pricing"),
  };

  return (
    <MarketingShell authMode="route" contentClassName="px-4 py-8 sm:px-6 lg:px-8">
      <div className="oa-container-marketing">
        <section className="oa-panel px-8 py-10">
          <p className="oa-eyebrow">{helpCopy.hero.eyebrow}</p>
          <h1 className="mt-5 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
            {helpCopy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-[var(--oa-muted)]">
            {helpCopy.hero.subtitle}
          </p>

          <p className="mt-10 text-xs uppercase tracking-[0.2em] text-[var(--oa-muted-soft)]">
            {helpCopy.sections.quickLinksEyebrow}
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
            {helpCopy.sections.quickLinksTitle}
          </h2>
          <div className="mt-8 grid gap-4 xl:grid-cols-3">
            {helpCopy.supportGroups.map((group) => {
              const links =
                group.title === "Conexão"
                  ? supportLinks.connection
                  : group.title === "Leitura"
                    ? supportLinks.reading
                    : supportLinks.billing;

              return (
                <article key={group.title} className="oa-panel-soft p-5">
                  <h2 className="text-lg font-semibold text-[var(--oa-ink-strong)]">{group.title}</h2>
                  <p className="mt-2 text-sm text-[var(--oa-muted)]">{group.description}</p>
                  <div className="mt-5 space-y-3">
                    {links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="block rounded-2xl border border-[var(--oa-border)] bg-white px-4 py-4 transition hover:border-[rgba(34,91,216,0.18)]"
                      >
                        <p className="text-sm font-semibold text-[var(--oa-ink-strong)]">{link.label}</p>
                        <p className="mt-2 text-sm text-[var(--oa-muted)]">{link.description}</p>
                      </Link>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <div className="oa-panel p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--oa-muted-soft)]">
              {helpCopy.sections.productMapEyebrow}
            </p>
            <div className="mt-4 space-y-4">
              {helpCopy.supportGroups.map((topic) => (
                <article key={topic.title} className="oa-panel-soft p-4">
                  <h2 className="text-lg font-semibold text-[var(--oa-ink-strong)]">{topic.title}</h2>
                  <p className="mt-2 text-sm text-[var(--oa-muted)]">{topic.description}</p>
                </article>
              ))}
            </div>
          </div>

          <aside className="oa-panel-accent p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--oa-accent-strong)]">{helpCopy.sections.recommendedFlowEyebrow}</p>
            <ol className="mt-4 space-y-3 text-sm text-[var(--oa-ink)]">
              {helpCopy.recommendedFlow.steps.map((step, index) => (
                <li key={step}>{index + 1}. {step}</li>
              ))}
            </ol>

            <div className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-white/75 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--oa-muted)]">
                {helpCopy.sections.returnLoopEyebrow}
              </p>
              <h2 className="mt-2 text-lg font-semibold text-[var(--oa-ink-strong)]">
                {helpCopy.sections.returnLoopTitle}
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[var(--oa-muted)]">
                {helpCopy.returnLoop.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-white/75 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--oa-muted)]">
                {helpCopy.supportCard.eyebrow}
              </p>
              <h2 className="mt-2 text-lg font-semibold text-[var(--oa-ink-strong)]">
                {helpCopy.supportCard.title}
              </h2>
              <p className="mt-3 text-sm text-[var(--oa-muted)]">
                {helpCopy.supportCard.body}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="oa-button-primary px-4 py-2 text-sm"
              >
                {helpCopy.supportCard.primaryCtaLabel}
              </Link>
              <Link
                href="/setup"
                className="oa-button-secondary px-4 py-2 text-sm"
              >
                {helpCopy.supportCard.secondaryCtaLabel}
              </Link>
            </div>
          </aside>
        </section>
      </div>
    </MarketingShell>
  );
}
