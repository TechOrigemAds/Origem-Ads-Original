import Reveal from "@/components/landing/Reveal";

const brands = ["Meta", "Google Ads", "TikTok", "Shopify", "Hotmart"];

export default function SocialProofSection() {
  return (
    <section className="relative z-10 px-6 py-14">
      <div className="mx-auto max-w-[1140px] text-center">
        <Reveal>
          <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
            Funciona com as principais plataformas
          </p>
        </Reveal>

        <Reveal delayMs={90}>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
            {brands.map((brand) => (
              <span
                key={brand}
                className="font-[var(--font-landing-display)] text-base font-bold tracking-tight text-white/25"
              >
                {brand}
              </span>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
