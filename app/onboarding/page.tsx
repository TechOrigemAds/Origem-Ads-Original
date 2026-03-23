import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

const onboardingCards = [
  {
    step: "01",
    title: "Organize suas origens",
    description:
      "Crie um link rastreável para cada campanha, criativo ou origem que você quer comparar com clareza.",
  },
  {
    step: "02",
    title: "Alimente o radar direito",
    description:
      "Sem links rastreáveis, o sistema não consegue ligar clique, conversa e decisão com confiança suficiente.",
  },
  {
    step: "03",
    title: "Veja o que pede atenção",
    description:
      "Depois que o tracking começa a rodar, o radar passa a mostrar o que pausar, ajustar ou aumentar.",
  },
];

const onboardingChecklist = [
  "Criar seus primeiros Tracking Links",
  "Colar os links nas campanhas certas",
  "Acompanhar a tabela do que está sendo rastreado",
  "Só depois abrir o radar esperando leitura útil",
];

export default function OnboardingEntryPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
                Onboarding
              </p>

              <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
                Vamos preparar o que o Origem Ads vai ler
              </h1>

              <p className="mt-3 text-sm leading-7 text-slate-300 sm:text-base">
                O primeiro valor do produto não vem de abrir um dashboard vazio.
                Ele vem de organizar bem as origens rastreáveis que vão alimentar
                o radar. É isso que permite ao sistema mostrar o que está
                trazendo clientes e o que está desperdiçando investimento.
              </p>
            </div>

            <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100">
              Trial ativo
              <div className="mt-1 text-xs text-cyan-200/80">
                Primeiro passo útil: Tracking Links
              </div>
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-full bg-white/10">
            <div className="h-2 w-1/4 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {onboardingCards.map((card) => (
              <div
                key={card.step}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
              >
                <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                  {card.step}
                </p>
                <h2 className="mt-3 text-lg font-semibold text-white">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {card.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                O que você vai fazer agora
              </p>

              <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-200">
                {onboardingChecklist.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-1 text-cyan-300">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/setup"
                  className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                >
                  Continuar onboarding
                </Link>

                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
                >
                  Ir direto para criar link
                </Link>
              </div>
            </div>

            <aside className="rounded-2xl border border-white/10 bg-slate-950/60 p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                Regra do produto
              </p>

              <h2 className="mt-2 text-xl font-semibold text-white">
                Primeiro tracking. Depois radar.
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-300">
                O radar fica muito mais útil quando cada campanha já tem uma
                origem rastreável bem definida. Por isso, o onboarding agora
                puxa você para setup e Tracking Links antes de tratar o dashboard
                como tela principal.
              </p>

              <div className="mt-5">
                <Link
                  href="/help"
                  className="inline-flex rounded-xl border border-white/15 px-4 py-2 text-sm text-white"
                >
                  Ver mapa do sistema
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}