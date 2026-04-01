import Link from "next/link";

export default function PreviewPage() {
  return (
    <div className="min-h-screen bg-[#050816] text-white">
      <div className="mx-auto max-w-5xl px-6 py-8 sm:px-8 lg:px-10">
        <header className="mb-8 flex items-center justify-between rounded-3xl border border-white/10 bg-white/[0.03] px-5 py-4 backdrop-blur">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <span className="text-sm font-semibold">OA</span>
            </div>
            <div>
              <div className="text-base font-semibold">Origem Ads</div>
              <div className="text-xs text-white/45">Primeira leitura</div>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/tracking-links"
              className="rounded-full border border-white/10 px-4 py-2 text-sm text-white/80 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
            >
              Meus links
            </Link>
          </div>
        </header>

        <section className="rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-8 shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-10">
          <div className="mb-6 inline-flex rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs uppercase tracking-[0.22em] text-cyan-300">
            sua primeira leitura
          </div>

          <h1 className="max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
            Seu primeiro sinal está pronto
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-7 text-white/72 sm:text-lg">
            Já existe base para começar a separar o que parece oportunidade do que pede atenção.
            A visão completa entra no próximo passo.
          </p>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-white/40">
                sinal encontrado
              </div>
              <p className="mt-3 text-lg font-medium">
                Sua primeira origem já começou a alimentar a leitura
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-white/40">
                o que isso indica
              </div>
              <p className="mt-3 text-lg font-medium">
                Agora já faz sentido começar a separar risco de oportunidade
              </p>
            </div>

            <div className="rounded-3xl border border-amber-400/15 bg-amber-400/[0.06] p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-300/80">
                próximo passo
              </div>
              <p className="mt-3 text-lg font-medium">
                Desbloquear a visão completa para acompanhar com mais clareza
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-6">
              <h2 className="text-xl font-semibold">Na visão completa, você também vê</h2>
              <ul className="mt-4 space-y-3 text-white/72">
                <li>• qual origem realmente gera conversa</li>
                <li>• onde pode haver desperdício</li>
                <li>• o que merece mais investimento</li>
              </ul>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-6">
              <div className="space-y-3">
                <Link
                  href="/paywall"
                  className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-white px-6 text-base font-medium text-[#08111f] transition hover:opacity-95"
                >
                  Continuar para a visão completa
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl border border-white/10 px-6 text-base font-medium text-white/78 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
                >
                  Voltar para meus links
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}