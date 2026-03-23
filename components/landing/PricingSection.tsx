import { landingCopy } from "@/lib/copy/landingCopy";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";

export default function PricingSection() {
  const plans = landingCopy.plans;
  const pricingPresentation = getPricingPresentation();

  const protecaoPlan = (pricingPresentation.plans ?? []).find(
    (plan) => plan.id === "protecao"
  );
  const lucroPlan = (pricingPresentation.plans ?? []).find(
    (plan) => plan.id === "lucro"
  );

  return (
    <section
      id="planos"
      className="relative z-10 scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
            {plans.title ?? ""}
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            {plans.subtitle ?? ""}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:items-stretch">
          {/* PROTEÇÃO */}
          <article className="flex h-full flex-col rounded-[28px] border border-white/10 bg-[#0b1220] p-6 shadow-[0_24px_60px_rgba(2,6,23,0.45)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  {plans.protecaoTitle ?? ""}
                </p>

                <div className="mt-4">
                  <p className="text-4xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
                    {protecaoPlan?.price ?? ""}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    {protecaoPlan?.period ?? ""}
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-300">
                Até 10 anúncios
              </span>
            </div>

            <p className="mt-5 text-base leading-relaxed text-slate-200 sm:text-lg">
              {plans.protecaoDescription ?? ""}
            </p>

            <ul className="mt-6 space-y-3">
              {(plans.protecaoBullets ?? []).map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-slate-300 sm:text-[15px]"
                >
                  <span className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-cyan-300" />
                  <span>{item ?? ""}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-2xl border border-cyan-300/10 bg-cyan-400/[0.04] px-4 py-3 text-sm text-slate-300">
              <span className="font-semibold text-white">Momento a-ha:</span>{" "}
              veja cedo o que está pedindo atenção antes de continuar investindo.
            </div>

            <div className="mt-auto pt-6">
              <button
                type="button"
                data-auth-open="signup"
                data-auth-plan="protecao"
                data-auth-source="pricing_protecao"
                className="w-full rounded-xl bg-white px-5 py-3.5 text-sm font-semibold text-slate-900 transition-all hover:-translate-y-0.5 hover:bg-slate-200 hover:shadow-[0_16px_35px_rgba(255,255,255,0.12)]"
              >
                {plans.protecaoCtaLabel ?? ""}
              </button>

              <p className="mt-4 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-500">
                {plans.protecaoFinePrint ?? ""}
              </p>
            </div>
          </article>

          {/* LUCRO */}
          <article className="relative flex h-full flex-col rounded-[28px] border border-cyan-300/50 bg-gradient-to-br from-cyan-400/20 to-blue-500/18 p-6 shadow-[0_28px_70px_rgba(8,47,73,0.5)] sm:p-7">
            <div className="absolute right-5 top-5 rounded-full border border-cyan-300/30 bg-cyan-300/12 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-100">
              Plano principal
            </div>

            <div className="flex items-start justify-between gap-4 pr-24">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-100/80">
                  {plans.lucroTitle ?? ""}
                </p>

                <div className="mt-4">
                  <p className="text-4xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
                    {lucroPlan?.price ?? ""}
                  </p>
                  <p className="mt-1 text-sm text-cyan-100/75">
                    {lucroPlan?.period ?? ""}
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-cyan-300/20 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-cyan-50">
                Até 30 anúncios
              </span>
            </div>

            <p className="mt-5 text-base leading-relaxed text-white sm:text-lg">
              {plans.lucroDescription ?? ""}
            </p>

            <ul className="mt-6 space-y-3">
              {(plans.lucroBullets ?? []).map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-slate-100 sm:text-[15px]"
                >
                  <span className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-cyan-200" />
                  <span>{item ?? ""}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-2xl border border-cyan-200/20 bg-white/[0.06] px-4 py-3 text-sm text-cyan-50">
              <span className="font-semibold text-white">Momento a-ha:</span>{" "}
              você deixa de só ver o problema e começa a decidir com mais segurança.
            </div>

            <div className="mt-auto pt-6">
              <button
                type="button"
                data-auth-open="signup"
                data-auth-plan="lucro"
                data-auth-source="pricing_lucro"
                className="w-full rounded-xl bg-cyan-300 px-5 py-3.5 text-sm font-semibold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-cyan-200 hover:shadow-[0_18px_40px_rgba(103,232,249,0.25)]"
              >
                {plans.lucroCtaLabel ?? ""}
              </button>

              <p className="mt-4 border-t border-cyan-200/15 pt-4 text-xs leading-relaxed text-cyan-100/70">
                {plans.lucroFinePrint ?? ""}
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}