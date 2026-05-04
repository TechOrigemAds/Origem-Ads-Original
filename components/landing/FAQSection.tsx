import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function FAQSection() {
  const faq = landingCopy.faq;

  return (
    <section className="relative px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <h2
              className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl lg:text-5xl"
              style={{ color: "var(--oa-text-primary)" }}
            >
              {faq.title}
            </h2>
          </div>
        </Reveal>

        <div className="mx-auto mt-6 max-w-[860px] space-y-3">
          {(faq.items ?? []).map((item, index) => (
            <Reveal key={item.id} delayMs={index * 70}>
              <details
                className="group overflow-hidden rounded-[24px] border transition-[border-color,box-shadow,transform,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5"
                style={{
                  borderColor: "rgba(255,255,255,0.08)",
                  background:
                    "linear-gradient(180deg, rgba(24,24,27,0.94) 0%, rgba(9,9,11,0.98) 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
                }}
              >
                <summary
                  className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold marker:hidden sm:px-6 sm:py-5 sm:text-[15px]"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  <span>{item.question}</span>

                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-180"
                    style={{
                      borderColor: "rgba(255,255,255,0.10)",
                      background: "rgba(255,255,255,0.04)",
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                      className="h-4 w-4"
                    >
                      <path
                        d="M5.5 7.5L10 12l4.5-4.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </summary>

                <div
                  className="border-t px-5 py-4 text-sm leading-relaxed transition-[opacity,transform,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none group-open:opacity-100 group-open:translate-y-0 opacity-95 translate-y-0.5 sm:px-6 sm:py-5"
                  style={{
                    borderColor: "rgba(255,255,255,0.06)",
                    color: "var(--oa-text-secondary)",
                  }}
                >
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

