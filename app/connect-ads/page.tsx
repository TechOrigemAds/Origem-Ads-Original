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
    <main className="min-h-screen bg-[#050b18] px-6 py-12 text-slate-100">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-slate-700/70 bg-[#0d1528] p-8 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
        <h1 className="text-3xl font-bold tracking-tight">Conecte sua conta de anuncios</h1>

        <div className="mt-8 space-y-3">
          <form action="/api/connect/meta/auth" method="get">
            <button
              type="submit"
              className="block w-full rounded-xl border border-blue-400/40 bg-blue-500/15 px-4 py-3 text-center text-sm font-semibold text-blue-100 transition-colors hover:bg-blue-500/25"
            >
              Conectar Meta Ads
            </button>
          </form>

          <form action="/api/ads/google/connect" method="get">
            <button
              type="submit"
              className="block w-full rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-center text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/25"
            >
              Conectar Google Ads
            </button>
          </form>
        </div>

        {errorMessage ? (
          <p className="mt-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </main>
  );
}
