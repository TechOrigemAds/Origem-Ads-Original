import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

const setupSteps = [
  {
    step: "01",
    title: "Crie um link",
    description:
      "O começo útil do produto agora é criar um link para o anúncio, campanha ou canal que você quer acompanhar.",
  },
  {
    step: "02",
    title: "Use o link no ponto certo",
    description:
      "Coloque esse link onde a conversa ou o clique realmente começam, para o produto ganhar contexto real.",
  },
  {
    step: "03",
    title: "Volte para a leitura",
    description:
      "Depois, acompanhe o que já merece atenção e o que pode virar decisão com mais clareza.",
  },
];

const whyThisMatters = [
  "Sem link em circulação, o produto não ganha contexto suficiente para uma leitura útil.",
  "Quanto melhor a separação entre campanhas, anúncios e canais, mais clara fica a comparação depois.",
  "O objetivo agora não é configurar tudo. É começar pelo passo mais concreto.",
];

export default function SetupPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-8 text-[#E5E2E1] sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.18),transparent_38%)]"
      />
      <div className="relative mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]">
            Caminho atualizado
          </p>

          <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1] sm:text-4xl">
            O começo mudou: agora você cria um link primeiro
          </h1>

          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#D5C4AB]/80 sm:text-base">
            Esta rota continua existindo por compatibilidade, mas o começo oficial
            do produto agora é mais direto: crie um link, coloque ele em circulação
            e depois acompanhe a leitura. Isso reduz atrito e deixa o valor mais
            claro desde o início.
          </p>

          <div className="mt-6 overflow-hidden rounded-full bg-white/10">
            <div className="h-2 w-1/3 rounded-full bg-gradient-to-r from-[#FFB800] to-[#D99200]" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {setupSteps.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-5"
              >
                <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                  {item.step}
                </p>
                <h2 className="mt-3 text-lg font-semibold text-[#E5E2E1]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/80">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                O que fazer agora
              </p>

              <ul className="mt-4 space-y-3 text-sm leading-6 text-[#EDE7DA]">
                {whyThisMatters.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-1 text-[#FFB800]">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
                >
                  Criar meu primeiro link
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
                >
                  Ver meus links
                </Link>
              </div>
            </div>

            <aside className="rounded-2xl border border-[#FFB800]/20 bg-[#FFB800]/10 p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-[#FFDCA1]">
                Depois, se precisar
              </p>

              <h2 className="mt-2 text-xl font-semibold text-[#E5E2E1]">
                Conexões entram como apoio
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#F4EFE6]">
                Quando fizer sentido, você pode preparar conexões mais avançadas.
                Mas elas não precisam mais aparecer como o começo da jornada.
              </p>

              <div className="mt-5">
                <Link
                  href="/help"
                  className="inline-flex rounded-xl border border-[#514532]/70 px-4 py-2 text-sm font-medium text-[#E5E2E1]"
                >
                  Abrir ajuda
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}