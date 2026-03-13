import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

export default async function ConnectAdsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const errorCode = toSingle(params.error);

  const errorMessage =
    errorCode === "tenant_not_found"
      ? "Nao foi possivel identificar seu tenant. Refaca o login e tente novamente."
      : errorCode === "ad_accounts_missing"
        ? "Tabela ad_accounts nao encontrada no banco. Execute as migrations pendentes."
        : errorCode === "save_failed"
          ? "Falha ao salvar a conexao da conta de anuncios. Tente novamente."
          : null;

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">Integracoes</p>
            <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
              Conecte suas contas Ads sem quebrar o fluxo
            </h1>
            <p className="mt-3 text-sm text-slate-300">
              Esta etapa liga as fontes que alimentam o dashboard. Depois de conectar, siga para a
              ativacao para validar pixel, webhook e o primeiro insight.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(260px,0.9fr)]">
            <div className="space-y-3">
              <form action="/api/connect/meta/auth" method="get">
                <button
                  type="submit"
                  className="block w-full rounded-2xl border border-blue-400/40 bg-blue-500/15 px-4 py-4 text-left text-sm font-semibold text-blue-100 transition-colors hover:bg-blue-500/25"
                >
                  <span className="block text-base text-white">Conectar Meta Ads</span>
                  <span className="mt-1 block text-xs text-blue-100/80">
                    Ideal para destravar contas, campanhas e leitura operacional no dashboard.
                  </span>
                </button>
              </form>

              <form action="/api/ads/google/connect" method="get">
                <button
                  type="submit"
                  className="block w-full rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-4 text-left text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/25"
                >
                  <span className="block text-base text-white">Conectar Google Ads</span>
                  <span className="mt-1 block text-xs text-emerald-100/80">
                    Use se sua operacao tambem depende de campanhas e conversoes do Google.
                  </span>
                </button>
              </form>

              {errorMessage ? (
                <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {errorMessage}
                </p>
              ) : null}
            </div>

            <aside className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Proxima acao</p>
              <h2 className="mt-2 text-xl font-semibold text-white">Nao pare nesta tela</h2>
              <p className="mt-2 text-sm text-slate-300">
                Assim que a conexao terminar, siga para a ativacao. Se precisar revisar contas
                conectadas, abra a area de Meta Ads.
              </p>

              <div className="mt-5 flex flex-col gap-3">
                <Link
                  href="/setup"
                  className="rounded-xl bg-cyan-400 px-4 py-2 text-center text-sm font-semibold text-slate-950"
                >
                  Continuar ativacao
                </Link>
                <Link
                  href="/dashboard/ads"
                  className="rounded-xl border border-white/20 px-4 py-2 text-center text-sm text-white"
                >
                  Revisar Meta Ads
                </Link>
                <Link
                  href="/help"
                  className="rounded-xl border border-white/20 px-4 py-2 text-center text-sm text-white"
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
