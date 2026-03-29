import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { authTheme } from "@/components/auth/authTheme";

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

const surfaceCard =
  "rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/55 p-5";

export default function OnboardingEntryPage() {
  return (
    <main className={`${authTheme.shell} px-4 sm:px-6 lg:px-8`}>
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className={authTheme.card}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className={authTheme.overline}>Onboarding</p>

              <h1 className={`mt-3 ${authTheme.heading} sm:text-4xl`}>
                Vamos preparar o que o Origem Ads vai ler
              </h1>

              <p className="mt-3 text-sm leading-7 text-[#D5C4AB]/85 sm:text-base">
                O primeiro valor do produto não vem de abrir um dashboard vazio.
                Ele vem de organizar bem as origens rastreáveis que vão alimentar
                o radar. É isso que permite ao sistema mostrar o que está
                trazendo clientes e o que está desperdiçando investimento.
              </p>
            </div>

            <div className="rounded-2xl border border-[#514532]/80 bg-[#2A2A2A] px-4 py-3 text-sm text-[#E5E2E1]">
              Trial ativo
              <div className="mt-1 text-xs text-[#D5C4AB]/85">
                Primeiro passo útil: Tracking Links
              </div>
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-full bg-[#2A2A2A]">
            <div className="h-2 w-1/4 rounded-full bg-[#FFB800]" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {onboardingCards.map((card) => (
              <div key={card.step} className={surfaceCard}>
                <p className={authTheme.overline}>{card.step}</p>
                <h2 className="mt-3 text-lg font-semibold text-[#E5E2E1]">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/85">
                  {card.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <div className={surfaceCard}>
              <p className={authTheme.overline}>O que você vai fazer agora</p>

              <ul className="mt-4 space-y-3 text-sm leading-6 text-[#E5E2E1]">
                {onboardingChecklist.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-1 text-[#FFB800]">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/setup" className={authTheme.primaryButton}>
                  Continuar onboarding
                </Link>

                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl border border-[#514532]/80 bg-[#1C1B1B] px-4 py-3 text-sm font-medium text-[#E5E2E1] transition-colors hover:bg-[#2A2A2A]"
                >
                  Ir direto para criar link
                </Link>
              </div>
            </div>

            <aside className={surfaceCard}>
              <p className={authTheme.overline}>Regra do produto</p>

              <h2 className="mt-2 text-xl font-semibold text-[#E5E2E1]">
                Primeiro tracking. Depois radar.
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/85">
                O radar fica muito mais útil quando cada campanha já tem uma
                origem rastreável bem definida. Por isso, o onboarding agora
                puxa você para setup e Tracking Links antes de tratar o dashboard
                como tela principal.
              </p>

              <div className="mt-5">
                <Link
                  href="/help"
                  className="inline-flex rounded-xl border border-[#514532]/80 bg-[#1C1B1B] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#2A2A2A]"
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
