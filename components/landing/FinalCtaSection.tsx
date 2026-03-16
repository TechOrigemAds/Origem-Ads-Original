import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FinalCtaSection() {
  const finalCta = landingCopy.finalCta;

  return (
    <section className="relative z-10 px-6 py-28">
      <div className="oa-container-marketing">
        <Reveal>
          <div className="oa-panel-accent mx-auto max-w-3xl overflow-hidden px-8 py-14 text-center sm:px-14">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-[var(--oa-ink-strong)] md:text-5xl">
              {finalCta.titleLines[0]}
              <br />
              {finalCta.titleLines[1]}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-[var(--oa-muted)]">
              {finalCta.subtitle}
            </p>

            <Link
              href="/?auth=signup"
              data-auth-open="signup"
              data-auth-source="final-cta"
              className="oa-button-primary mt-8 px-8 py-3.5 text-base"
            >
              {finalCta.primaryCtaLabel}
              <span aria-hidden="true">&rarr;</span>
            </Link>

            <p className="mt-5 text-xs text-[var(--oa-muted-soft)]">
              {finalCta.note}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
