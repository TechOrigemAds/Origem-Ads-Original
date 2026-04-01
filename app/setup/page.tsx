import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

const setupSteps = [
  {
    step: "01",
    title: "Crie links rastreáveis",
    description:
      "Cada campanha precisa de uma origem própria. É isso que começa a alimentar o radar com sinais reais.",
  },
  {
    step: "02",
    title: "Cole os links nas campanhas",
    description:
      "Use um link por anúncio, conjunto ou origem que você queira comparar com clareza.",
  },
  {
    step: "03",
    title: "Acompanhe o que o sistema lê",
    description:
      "Depois, use a tabela de tracking para ver o que já está sendo rastreado e o que ainda falta organizar.",
  },
];

const whyThisMatters = [
  "Sem Tracking Links, o radar não sabe de onde vieram as conversas.",
  "Quanto melhor a separação das origens, mais clara fica a decisão do sistema.",
  "O objetivo agora não é ver tudo. É alimentar corretamente o que realmente importa.",
];

export default function SetupPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
            Setup inicial
          </p>

          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            Antes do radar, organize o que ele vai ler
          </h1>

          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
            O Origem Ads só consegue mostrar com clareza o que pausar, ajustar ou
            aumentar quando cada origem está rastreável. O primeiro passo útil
            não é abrir o dashboard vazio. É criar seus Tracking Links.
          </p>

          <div className="mt-6 overflow-hidden rounded-full bg-white/10">
            <div className="h-2 w-1/3 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {setupSteps.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
              >
                <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                  {item.step}
                </p>
                <h2 className="mt-3 text-lg font-semibold text-white">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                O que fazer agora
              </p>

              <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-200">
                {whyThisMatters.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-1 text-cyan-300">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                >
                  Criar meu primeiro link
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
                >
                  Ver meus tracking links
                </Link>
              </div>
            </div>

            <aside className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-cyan-200">
                Próximo passo opcional
              </p>

              <h2 className="mt-2 text-xl font-semibold text-white">
                Conectar contas depois
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-100/90">
                Se você já quiser preparar uma leitura mais rica, conecte suas contas
                de mídia depois de organizar os links. Mas o ponto de partida mais útil
                para o radar é o tracking bem estruturado.
              </p>

              <div className="mt-5">
                <Link
                  href="/connect-ads"
                  className="inline-flex rounded-xl border border-cyan-200/30 px-4 py-2 text-sm font-medium text-cyan-100"
                >
                  Conectar contas
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}