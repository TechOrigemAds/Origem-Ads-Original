import Link from "next/link";
import Reveal from "@/components/landing/Reveal";

type Plan = {
  id: string;
  name: string;
  price: string;
  desc: string;
  featured?: boolean;
  features: string[];
};

const plans: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    price: "200",
    desc: "Para quem esta comecando a escalar com consciencia.",
    features: [
      "Ate 50 anuncios rastreados",
      "Insights automaticos de ROI",
      "Dashboard de performance",
      "Integracao Meta + Google",
      "Suporte por email",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "400",
    desc: "Para quem investe forte em ads e nao quer adivinhar.",
    featured: true,
    features: [
      "Ate 300 anuncios rastreados",
      "Insights avancados com IA",
      "Historico completo 12 meses",
      "Alertas em tempo real",
      "API + Webhooks",
      "Suporte prioritario",
    ],
  },
];

export default function PricingSection() {
  return (
    <section id="precos" className="relative z-10 scroll-mt-24 px-6 py-24">
      <div className="mx-auto max-w-[1140px] text-center">
        <Reveal>
          <span className="inline-block rounded-full border border-blue-400/25 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-blue-300">
            Planos
          </span>
          <h2 className="mt-4 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-100 md:text-6xl">
            Preco simples,
            <br />
            resultado real.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-slate-300">
            Sem taxa por performance e sem surpresa na fatura.
          </p>
        </Reveal>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
          {plans.map((plan, index) => (
            <Reveal key={plan.id} delayMs={index * 100}>
              <article
                className={`relative h-full rounded-3xl border p-8 text-left transition-all hover:-translate-y-1 hover:shadow-[0_30px_60px_rgba(0,0,0,0.35)] ${
                  plan.featured
                    ? "border-blue-400/35 bg-gradient-to-br from-blue-500/15 to-emerald-500/10"
                    : "border-white/10 bg-white/[0.04]"
                }`}
              >
                {plan.featured ? (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white">
                    Mais popular
                  </div>
                ) : null}

                <p className="font-[var(--font-landing-display)] text-2xl font-bold text-slate-100">{plan.name}</p>

                <div className="mt-3 flex items-end gap-1">
                  <span className="text-xl font-semibold text-slate-400">R$</span>
                  <span className="font-[var(--font-landing-display)] text-6xl font-extrabold leading-none text-transparent [background-image:linear-gradient(135deg,#3b82f6,#06d6a0)] [background-clip:text]">
                    {plan.price}
                  </span>
                  <span className="mb-1 text-base text-slate-400">/mes</span>
                </div>

                <p className="mt-3 text-sm text-slate-300">{plan.desc}</p>

                <ul className="mt-6 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-slate-200">
                      <span className="text-emerald-300">+</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={`/?auth=signup&plan=${plan.id}`}
                  data-auth-open="signup"
                  data-auth-plan={plan.id}
                  data-auth-source={`pricing-${plan.id}`}
                  className={`mt-7 block rounded-xl px-4 py-3 text-center text-sm font-semibold transition-all ${
                    plan.featured
                      ? "bg-gradient-to-br from-blue-500 to-blue-700 text-white hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(59,130,246,0.45)]"
                      : "border border-white/15 bg-transparent text-slate-100 hover:border-blue-300/35 hover:bg-white/[0.05]"
                  }`}
                >
                  Comecar gratis 14 dias
                </Link>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal delayMs={140}>
          <p className="mt-6 text-sm text-slate-400">
            14 dias gratis - Cancele quando quiser - Sem cartao para iniciar
          </p>
        </Reveal>
      </div>
    </section>
  );
}
