import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import type { LandingCopy } from "@/lib/copy/landingCopy";

type ProofSectionProps = {
  copy: LandingCopy;
};

export default function ProofSection({ copy }: ProofSectionProps) {
  const section = copy.proof;

  return (
    <section id="prova" className="relative z-10 px-6 py-16 md:py-22">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] text-[var(--oa-ink-strong)] md:text-5xl">
              {section.title}
            </h2>
            <p className="mt-3 max-w-2xl text-lg text-[var(--oa-muted)]">
              {section.subtitle}
            </p>
          </div>
        </Reveal>

        <Reveal delayMs={120}>
          <div className="mt-8 rounded-[22px] border border-[var(--oa-border)] bg-white/78 p-6 shadow-[0_18px_44px_rgba(15,23,40,0.06)] backdrop-blur">
            <div className="grid gap-4 md:grid-cols-[1fr_0.8fr] md:items-center">
              <div className="space-y-2">
                {section.items.map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                        {labelFor(item.kind)}
                      </p>
                      <p className="text-sm text-[var(--oa-ink)]">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-[18px] border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-5">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
                  Preview rápido
                </p>
                <ul className="mt-3 space-y-3 text-sm text-[var(--oa-ink-strong)]">
                  {section.items.map((item) => (
                    <li key={item.title} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--oa-accent)]" />
                      <span className="font-medium">{item.title}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  data-auth-open="signup"
                  data-auth-source="proof-inline"
                  data-track-events="cta_clicked,guided_diagnosis_started"
                  data-track-section="proof"
                  data-track-cta-name={section.ctaLabel}
                  data-track-entry-point="proof-inline"
                  data-track-source-section="proof"
                  data-track-target-path="/signup"
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--oa-accent-strong)] underline decoration-[var(--oa-accent-strong)] decoration-2 underline-offset-4"
                >
                  {section.ctaLabel}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function labelFor(kind: "best" | "waste" | "action") {
  if (kind === "best") return "Melhor sinal";
  if (kind === "waste") return "Maior desperdício";
  return "Ação sugerida";
}
