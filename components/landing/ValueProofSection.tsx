import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";

type ValueProofSectionProps = {
  copy: LandingCopy;
};

export default function ValueProofSection({ copy }: ValueProofSectionProps) {
  const section = copy.valueProof;

  return (
    <section className="relative z-10 px-6 py-24">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <span className="oa-eyebrow">{section.eyebrow}</span>
            <h2 className="mt-5 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-6xl">
              {section.title}
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-[var(--oa-muted)]">
              {section.subtitle}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
          <Reveal>
            <div className="grid gap-4 md:grid-cols-2">
              <article className="oa-panel p-6">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--oa-muted-soft)]">
                  {section.leadingCard.eyebrow}
                </p>
                <h3 className="mt-3 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                  {section.leadingCard.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--oa-muted)]">
                  {section.leadingCard.body}
                </p>
                <div className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                    {section.leadingCard.metricLabel}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                    {section.leadingCard.metricValue}
                  </p>
                </div>
                <p className="mt-4 text-sm text-[#9a3412]">{section.leadingCard.footnote}</p>
              </article>

              <article className="oa-panel border-[rgba(19,121,91,0.16)] bg-[var(--oa-success-soft)] p-6">
                <p className="text-xs uppercase tracking-[0.18em] text-[#166534]">
                  {section.supportingCard.eyebrow}
                </p>
                <h3 className="mt-3 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                  {section.supportingCard.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--oa-muted)]">
                  {section.supportingCard.body}
                </p>
                <div className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-white/80 p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--oa-muted-soft)]">
                    {section.supportingCard.metricLabel}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                    {section.supportingCard.metricValue}
                  </p>
                </div>
                <p className="mt-4 text-sm text-[#166534]">{section.supportingCard.footnote}</p>
              </article>
            </div>
          </Reveal>

          <Reveal delayMs={100}>
            <aside className="oa-panel-accent p-6">
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--oa-accent-strong)]">
                {section.decisions.eyebrow}
              </p>
              <h3 className="mt-3 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                {section.decisions.title}
              </h3>

              <div className="mt-6 space-y-3">
                {section.decisions.items.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-[var(--oa-border)] bg-white/80 px-4 py-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-base font-semibold text-[var(--oa-ink-strong)]">
                        {item.label}
                      </p>
                    </div>
                    <p className="mt-2 text-sm text-[var(--oa-muted)]">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
