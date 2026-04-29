import Link from "next/link";
import Reveal from "@/components/landing/Reveal";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function HeroSection() {
  const hero = landingCopy.hero;

  return (
    <section className="relative px-4 pb-6 pt-24 sm:px-6 lg:px-8 lg:pb-8 lg:pt-28">
      <div className="mx-auto max-w-[1200px]">
        <div className="landing-hero-card relative overflow-hidden rounded-[32px] border border-white/6 bg-[linear-gradient(135deg,rgba(9,9,11,0.98)_0%,rgba(17,17,20,0.96)_48%,rgba(9,9,11,0.98)_100%)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 18% 0%, rgba(255,184,0,0.10) 0%, transparent 34%), radial-gradient(circle at 88% 100%, rgba(0,215,254,0.10) 0%, transparent 32%)",
            }}
          />

          <div className="relative px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-20">
            <Reveal>
              <div className="mx-auto flex min-h-[320px] max-w-[1040px] flex-col items-center justify-center text-center sm:min-h-[360px] lg:min-h-[440px]">
                <div
                  className="inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]"
                  style={{
                    borderColor: "rgba(255,184,0,0.20)",
                    background: "rgba(255,184,0,0.08)",
                    color: "var(--oa-amber)",
                  }}
                >
                  {hero.eyebrow ?? ""}
                </div>

                <h1 className="mt-6 max-w-[980px] font-[var(--font-landing-display)] text-[2.7rem] font-extrabold leading-[0.94] tracking-[-0.06em] text-[var(--oa-text-primary)] sm:text-[3.7rem] lg:text-[5.3rem]">
                  Veja quais anúncios trazem{" "}
                  <span style={{ color: "var(--oa-amber)" }}>clientes</span> — e
                  quais estão{" "}
                  <span style={{ color: "var(--oa-red)" }}>
                    queimando dinheiro.
                  </span>
                </h1>

                <p
                  className="mt-6 max-w-[760px] text-[15px] leading-relaxed sm:text-base lg:text-[1.08rem]"
                  style={{ color: "var(--oa-text-secondary)" }}
                >
                  Configure uma vez. Depois o radar mostra o que pausar,
                  ajustar ou escalar.
                </p>

                <div className="mt-8 flex w-full max-w-[560px] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:justify-center">
                  <button
                    type="button"
                    data-auth-open="signup"
                    data-auth-plan="protecao"
                    data-auth-source="hero-primary"
                    className="landing-cta inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold transition-transform duration-150 active:scale-[0.99] sm:w-auto"
                  >
                    {hero.primaryCtaLabel ?? ""}
                    <span aria-hidden="true">→</span>
                  </button>

                  <Link
                    href="/pricing"
                    className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl border px-6 py-3.5 text-sm font-semibold transition-all transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 sm:w-auto"
                    style={{
                      borderColor: "rgba(255,255,255,0.10)",
                      background: "rgba(255,255,255,0.04)",
                      color: "var(--oa-text-primary)",
                    }}
                  >
                    {hero.secondaryCtaLabel ?? ""}
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
