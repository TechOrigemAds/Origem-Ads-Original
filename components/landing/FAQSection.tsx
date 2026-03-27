import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FAQSection() {
  const faq = landingCopy.faq;

  return (
    <section className="relative px-6 py-14 lg:py-16">
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">
              {faq.title}
            </h2>
          </div>
        </Reveal>

        <div className="mx-auto mt-8 max-w-[860px] space-y-3">
          {(faq.items ?? []).map((item, index) => (
            <Reveal key={item.id} delayMs={index * 70}>
              <details className="group overflow-hidden rounded-2xl border border-white/8 bg-white/[0.03] open:border-white/14 open:bg-white/[0.05]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-100 marker:hidden sm:px-6 sm:text-[15px]">
                  <span>{item.question}</span>
                  <span className="text-slate-500 transition-transform duration-300 group-open:rotate-180">⌄</span>
                </summary>
                <div className="border-t border-white/6 px-5 py-4 text-sm leading-relaxed text-slate-300 sm:px-6">
                  {item.answer}
                </div>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
