import { landingCopy } from "@/lib/copy/landingCopy";

export default function PricingSection() {
  const plans = landingCopy.plans;

  return (
    <section id="planos" className="px-6 py-20 lg:py-28">
      <div className="mx-auto max-w-5xl text-center">

        {/* Title */}
        <h2 className="text-3xl font-semibold text-white sm:text-4xl">
          {plans.title}
        </h2>

        {/* Subtitle */}
        <p className="mt-4 text-slate-400 max-w-2xl mx-auto">
          {plans.subtitle}
        </p>

        {/* Cards */}
        <div className="mt-12 grid gap-6 lg:grid-cols-2">

          {/* PROTEÇÃO */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-left">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {plans.protecaoTitle}
            </p>

            <p className="mt-3 text-lg font-medium text-white">
              {plans.protecaoDescription}
            </p>

            <ul className="mt-5 space-y-2 text-sm text-slate-300">
              <li>Primeiro sinal das campanhas</li>
              <li>Melhor e pior origem identificadas</li>
              <li>O que parar, ajustar ou aumentar</li>
              <li>Acompanhamento contínuo do essencial</li>
            </ul>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="pricing_protecao"
              className="mt-6 w-full rounded-lg bg-white text-slate-900 py-3 text-sm font-semibold hover:bg-slate-200 transition"
            >
              {plans.protecaoCtaLabel}
            </button>

            <p className="mt-3 text-xs text-slate-500">
              {plans.protecaoFinePrint}
            </p>
          </div>

          {/* LUCRO */}
          <div className="rounded-xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 p-6 text-left">
            <p className="text-xs uppercase tracking-wide text-cyan-300">
              {plans.lucroTitle}
            </p>

            <p className="mt-3 text-lg font-medium text-white">
              {plans.lucroDescription}
            </p>

            <ul className="mt-5 space-y-2 text-sm text-slate-200">
              <li>Tudo do Proteção</li>
              <li>Mais sinais para decidir com segurança</li>
              <li>Relatórios automáticos no WhatsApp</li>
              <li>Leak detector (perda de dinheiro invisível)</li>
            </ul>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="lucro"
              data-auth-source="pricing_lucro"
              className="mt-6 w-full rounded-lg bg-cyan-400 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition"
            >
              {plans.lucroCtaLabel}
            </button>

            <p className="mt-3 text-xs text-slate-400">
              {plans.lucroFinePrint}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}