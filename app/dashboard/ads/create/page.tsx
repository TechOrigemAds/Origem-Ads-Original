"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

function buildTrackingNewUrl(campaignName: string): string {
  const params = new URLSearchParams();
  params.set("source", "meta");
  params.set("campaign", campaignName);
  params.set("utm_source", "meta_ads");
  params.set("utm_medium", "cpc");
  params.set("utm_campaign", campaignName);
  return `/dashboard/tracking-links/new?${params.toString()}`;
}

export default function AdsCreatePage() {
  const router = useRouter();
  const [campaignName, setCampaignName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const suggestedUrl = useMemo(() => {
    if (!campaignName.trim()) {
      return "Preencha o nome da campanha para gerar o link rastreavel.";
    }

    return buildTrackingNewUrl(campaignName.trim());
  }, [campaignName]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedCampaign = campaignName.trim();

    if (!normalizedCampaign) {
      setErrorMessage("Informe o nome da campanha.");
      return;
    }

    setErrorMessage(null);
    router.push(buildTrackingNewUrl(normalizedCampaign));
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <p className="text-xs uppercase tracking-[0.14em] text-slate-400">Ads Builder</p>
          <h1 className="mt-1 text-3xl font-bold">Criar Anuncio</h1>
          <p className="mt-2 text-sm text-slate-400">
            Configure os parametros base de campanha e gere um link rastreavel no Tracking Links.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/70 p-5"
        >
          <section className="rounded-lg border border-slate-800 bg-slate-900/80 p-4">
            <h2 className="text-lg font-semibold">Meta Ads</h2>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.08em] text-slate-400">Plataforma</span>
                <input
                  value="Meta Ads"
                  disabled
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-200"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.08em] text-slate-400">Nome da campanha</span>
                <input
                  value={campaignName}
                  onChange={(event) => setCampaignName(event.target.value)}
                  placeholder="Teste Meta"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:ring"
                />
              </label>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.08em] text-slate-400">utm_source</span>
                <input
                  value="meta_ads"
                  disabled
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-200"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.08em] text-slate-400">utm_medium</span>
                <input
                  value="cpc"
                  disabled
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-200"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.08em] text-slate-400">utm_campaign</span>
                <input
                  value={campaignName || "(sera definido com o nome da campanha)"}
                  disabled
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-200"
                />
              </label>
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900/80 p-4 opacity-70">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Google Ads</h2>
              <span className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300">
                Em breve
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Integracao de criacao assistida para Google Ads sera liberada nas proximas etapas.
            </p>
          </section>

          {errorMessage ? (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {errorMessage}
            </div>
          ) : null}

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-400">
            {suggestedUrl}
          </div>

          <button
            type="submit"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400"
          >
            Gerar link rastreavel
          </button>
        </form>
      </div>
    </main>
  );
}
