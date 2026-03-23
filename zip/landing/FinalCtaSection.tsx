import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FinalCtaSection() {
  const finalCta = landingCopy.finalCta;

  return (
    <section className="relative z-10 px-6 py-28">
      <div className="mx-auto max-w-[1140px]">
        <Reveal>
          <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-blue-400/30 bg-gradient-to-br from-blue-500/15 to-emerald-500/10 px-8 py-14 text-center sm:px-14">
            <h2 className="font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-5xl">
              {(finalCta.titleLines ?? [])[0] ?? ""}
              <br />
              {(finalCta.titleLines ?? [])[1] ?? ""}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-slate-300">
              {finalCta.subtitle ?? ""}
            </p>

            <Link
              href="/?auth=signup"
              data-auth-open="signup"
              data-auth-source="final-cta"
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 px-8 py-3.5 text-base font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(59,130,246,0.45)]"
            >
              {finalCta.primaryCtaLabel ?? ""}
              <span aria-hidden="true">&rarr;</span>
            </Link>

            <p className="mt-5 text-xs text-slate-400">
              {finalCta.note ?? ""}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
