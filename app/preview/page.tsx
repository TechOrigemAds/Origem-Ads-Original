import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

export default function PreviewPage() {
  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-5xl">
        <ProductNav />

        <section className="mt-4 rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mb-6 inline-flex rounded-full border border-[#7B5D1D]/60 bg-[#FFB800]/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
            primeira leitura
          </div>

          <h1 className="max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
            Seu primeiro sinal ja apareceu
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-7 text-[#D5C4AB]/82 sm:text-lg">
            Essa e a sua primeira leitura. Voce ja comecou a alimentar essa visao
            com os seus links, e agora da para separar melhor o que merece atencao
            do que pode esperar.
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#D5C4AB]/72 sm:text-base">
            Ainda e uma leitura inicial, nao a visao completa.
          </p>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <div className="rounded-3xl border border-[#514532]/70 bg-[#171717]/85 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-[#D5C4AB]/55">
                sinal encontrado
              </div>
              <p className="mt-3 text-lg font-medium text-[#F7F3EE]">
                Ja existe movimento inicial no caminho que voce comecou a acompanhar
              </p>
            </div>

            <div className="rounded-3xl border border-[#514532]/70 bg-[#171717]/85 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-[#D5C4AB]/55">
                o que isso indica
              </div>
              <p className="mt-3 text-lg font-medium text-[#F7F3EE]">
                Ja da para comecar a separar risco de oportunidade com mais clareza
              </p>
            </div>

            <div className="rounded-3xl border border-[#7B5D1D]/60 bg-[#FFB800]/10 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
                proximo passo
              </div>
              <p className="mt-3 text-lg font-medium text-[#F7F3EE]">
                A visao completa entra no proximo passo para decidir com mais seguranca
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-[#514532]/70 bg-[#171717]/85 p-6">
              <h2 className="text-xl font-semibold text-[#F7F3EE]">
                Na visao completa, voce tambem acompanha
              </h2>
              <ul className="mt-4 space-y-3 text-[#D5C4AB]/82">
                <li>- comparacao mais clara entre links e campanhas</li>
                <li>- onde o desperdicio pede ajuste antes de escalar</li>
                <li>- o que merece prioridade na proxima decisao</li>
              </ul>
            </div>

            <div className="rounded-3xl border border-[#514532]/70 bg-[#171717]/85 p-6">
              <div className="space-y-3">
                <Link
                  href="/paywall"
                  className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-medium text-[#2A1A00] transition hover:bg-[#F5C443]"
                >
                  Continuar para a visao completa
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl border border-[#514532]/80 bg-[#171717] px-6 text-base font-medium text-[#E5E2E1] transition hover:bg-[#222222]"
                >
                  Voltar para meus links
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
