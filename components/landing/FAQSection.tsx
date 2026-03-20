import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FAQSection() {
  const faq = landingCopy.faq;

  return (
    <section id="faq" className="relative z-10 px-6 py-18 lg:py-22">
      <div className="mx-auto max-w-[980px]">
        <Reveal>
          <div className="text-center">
            <h2 className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.02em] text-slate-100 sm:text-4xl">
              {faq.title ?? ""}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-slate-300">{faq.subtitle ?? ""}</p>
          </div>
        </Reveal>

        <div className="mt-8 space-y-3">
          {(faq.items ?? []).map((item, index) => (
            <Reveal key={item?.id ?? `${index}`} delayMs={index * 70}>
              <article className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4">
                <h3 className="text-base font-semibold text-slate-100">{item?.question ?? ""}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{item?.answer ?? ""}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
