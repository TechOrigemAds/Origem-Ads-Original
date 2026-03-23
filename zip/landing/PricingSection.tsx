import { landingCopy } from "@/lib/copy/landingCopy";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";

export default function PricingSection() {
  const plans = landingCopy.plans;
  const pricingPresentation = getPricingPresentation();
  const protecaoPlan = (pricingPresentation.plans ?? []).find((plan) => plan.id === "protecao");
  const lucroPlan = (pricingPresentation.plans ?? []).find((plan) => plan.id === "lucro");

  return (
    <section id="planos" className="px-6 py-18 lg:py-24">
      <div className="mx-auto max-w-5xl text-center">

        {/* Title */}
        <h2 className="text-3xl font-semibold text-white sm:text-4xl">
          {plans.title ?? ""}
        </h2>

        {/* Subtitle */}
        <p className="mt-4 text-slate-400 max-w-2xl mx-auto">
          {plans.subtitle ?? ""}
        </p>

        {/* Cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-2">

          {/* PROTEÇÃO */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-left shadow-[0_20px_45px_rgba(2,6,23,0.4)]">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {plans.protecaoTitle ?? ""}
            </p>
            <p className="mt-4 text-4xl font-extrabold tracking-[-0.02em] text-white sm:text-5xl">
              {protecaoPlan?.price ?? ""}
            </p>
            <p className="mt-1 text-sm text-slate-400">
              {protecaoPlan?.period ?? ""}
            </p>

            <p className="mt-3 text-lg font-medium text-white">
              {plans.protecaoDescription ?? ""}
            </p>

            <ul className="mt-4 space-y-1.5 text-sm text-slate-300">
              {(plans.protecaoBullets ?? []).map((item) => (
                <li key={item}>{item ?? ""}</li>
              ))}
            </ul>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="pricing_protecao"
              className="mt-6 w-full rounded-xl bg-white py-3.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-200"
            >
              {plans.protecaoCtaLabel ?? ""}
            </button>

            <p className="mt-4 border-t border-white/10 pt-3 text-xs text-slate-500">
              {plans.protecaoFinePrint ?? ""}
            </p>
          </div>

          {/* LUCRO */}
          <div className="relative rounded-2xl border border-cyan-300/40 bg-gradient-to-br from-cyan-500/14 to-blue-500/12 p-6 text-left shadow-[0_22px_50px_rgba(8,47,73,0.45)]">
            <span className="absolute right-4 top-4 rounded-full border border-cyan-300/30 bg-cyan-400/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-cyan-100">
              Plano principal
            </span>
            <p className="text-xs uppercase tracking-wide text-cyan-200">
              {plans.lucroTitle ?? ""}
            </p>
            <p className="mt-4 text-4xl font-extrabold tracking-[-0.02em] text-white sm:text-5xl">
              {lucroPlan?.price ?? ""}
            </p>
            <p className="mt-1 text-sm text-cyan-100/80">
              {lucroPlan?.period ?? ""}
            </p>

            <p className="mt-3 text-lg font-medium text-white">
              {plans.lucroDescription ?? ""}
            </p>

            <ul className="mt-4 space-y-1.5 text-sm text-slate-100">
              {(plans.lucroBullets ?? []).map((item) => (
                <li key={item}>{item ?? ""}</li>
              ))}
            </ul>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="lucro"
              data-auth-source="pricing_lucro"
              className="mt-6 w-full rounded-xl bg-cyan-300 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
            >
              {plans.lucroCtaLabel ?? ""}
            </button>

            <p className="mt-4 border-t border-cyan-300/20 pt-3 text-xs text-cyan-100/70">
              {plans.lucroFinePrint ?? ""}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
