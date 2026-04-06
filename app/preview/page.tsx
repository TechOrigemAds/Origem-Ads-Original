import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

export default function PreviewPage() {
  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-5xl">
        <ProductNav />

        <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              Sua primeira leitura
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              Já apareceu uma diferença real
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
              Seus links já começaram a mostrar diferença entre o que traz
              conversa e o que pede revisão.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-3xl rounded-[30px] border border-[#6E5520]/65 bg-[linear-gradient(180deg,rgba(28,28,28,0.96),rgba(18,18,18,0.96))] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.34)] sm:p-8">
            <div className="space-y-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#F7D77A]/80">
                  Melhor começo até agora
                </p>
                <p className="mt-2 text-2xl font-semibold text-[#F7F3EE]">
                  Um dos seus links já começou melhor
                </p>
                <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/80">
                  Ele já dá mais sinal de conversa do que os outros e merece sua
                  atenção primeiro.
                </p>
              </div>

              <div className="h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.22),transparent)]" />

              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/65">
                  Pede revisão
                </p>
                <p className="mt-2 text-2xl font-semibold text-[#F7F3EE]">
                  Outro ainda precisa de mais contexto
                </p>
                <p className="mt-2 text-sm leading-6 text-[#D5C4AB]/80">
                  Ele ainda não mostrou força suficiente para decidir com
                  confiança.
                </p>
              </div>

              <div className="rounded-2xl border border-[#514532]/60 bg-[#161616] px-4 py-4">
                <p className="text-lg font-semibold text-[#F7F3EE]">
                  Você já saiu do escuro.
                </p>
              </div>
            </div>
          </div>

          <div className="mx-auto mt-8 max-w-2xl text-center">
            <h2 className="text-2xl font-semibold text-[#F7F3EE]">
              Ao continuar, você vê com mais clareza
            </h2>

            <ul className="mt-4 space-y-3 text-sm leading-6 text-[#D5C4AB]/82 sm:text-base">
              <li>qual link realmente puxa conversa</li>
              <li>onde vale revisar antes de investir mais</li>
              <li>o que ajustar, observar ou aumentar</li>
            </ul>
          </div>

          <div className="mt-10 flex flex-col items-center gap-3">
            <Link
              href="/paywall"
              className="inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:brightness-105"
            >
              Continuar minha leitura
            </Link>

            <Link
              href="/dashboard/tracking-links"
              className="inline-flex min-h-12 items-center justify-center rounded-2xl px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
            >
              Voltar para meus links
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}