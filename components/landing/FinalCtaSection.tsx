import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FinalCtaSection() {
  const finalCta = landingCopy.finalCta;

  return (
    <section className="relative z-10 px-6 py-22 lg:py-24">
      <div className="mx-auto max-w-[980px]">
        <Reveal>
          <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-blue-400/30 bg-gradient-to-br from-blue-500/15 to-emerald-500/10 px-8 py-12 text-center sm:px-14">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-slate-100 md:text-5xl">
              {finalCta.titleLines?.join(" ") ?? ""}
            </h2>

            <Link
              href="/?auth=signup"
              data-auth-open="signup"
              data-auth-source="final-cta"
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 px-8 py-3.5 text-base font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(59,130,246,0.45)]"
            >
              {finalCta.primaryCtaLabel ?? ""}
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
