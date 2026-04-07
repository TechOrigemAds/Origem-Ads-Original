"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const AUDIT_HISTORY_ROUTE = "/setup";

export default function FirstLinkReadyPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [copied, setCopied] = useState(false);

  const trackingLink = useMemo(() => {
    return (
      searchParams.get("trackingLink") ||
      "https://origemads.com/r/primeiro-sinal-whatsapp"
    );
  }, [searchParams]);

  const linkId = useMemo(() => searchParams.get("linkId"), [searchParams]);

  const detailRoute = useMemo(() => {
    if (linkId) {
      return `/dashboard/tracking-links/${linkId}`;
    }

    return "/dashboard/tracking-links";
  }, [linkId]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(trackingLink);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch (error) {
      console.error("Falha ao copiar link", error);
    }
  }

  function handleOpenDetails() {
    router.push(detailRoute);
  }

  function handleAuditHistory() {
    router.push(AUDIT_HISTORY_ROUTE);
  }

  function handleCreateAnother() {
    router.push("/dashboard/tracking-links/new");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0c111d] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[20%] h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-emerald-500/8 blur-[140px]" />
        <div className="absolute right-[8%] top-[16%] h-40 w-40 rounded-full bg-cyan-400/6 blur-[100px]" />
        <div className="absolute bottom-[8%] left-[8%] h-44 w-44 rounded-full bg-amber-300/5 blur-[90px]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl items-center justify-center px-6 py-16">
        <div className="w-full max-w-5xl space-y-10">
          <div className="space-y-4 text-center">
            <p className="text-[11px] uppercase tracking-[0.24em] text-white/30">
              Origem Ads
            </p>

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10 shadow-[0_0_40px_rgba(16,185,129,0.14)]">
              <span className="text-2xl text-emerald-300">✓</span>
            </div>

            <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
              Seu primeiro link está pronto. Agora escolha como quer avançar.
            </h1>

            <p className="mx-auto max-w-3xl text-base leading-relaxed text-white/60 md:text-lg">
              Você pode começar a coletar sinais novos com esse link ou auditar
              o que já investiu para encontrar oportunidades mais cedo.
            </p>
          </div>

          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl md:p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div className="text-left">
                <p className="text-sm font-medium text-white/80">
                  Seu link de rastreamento
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-emerald-300/75">
                  pronto para usar
                </p>
              </div>

              <span className="rounded-full border border-emerald-400/15 bg-emerald-400/10 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-emerald-300/80">
                ativo
              </span>
            </div>

            <div className="flex flex-col gap-3 md:flex-row">
              <div className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#0a0f1a] px-4 py-4 text-left">
                <span className="block truncate text-sm text-white/75 md:text-base">
                  {trackingLink}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] px-5 text-sm font-medium text-white transition hover:bg-white/[0.08] md:min-w-[156px]"
              >
                {copied ? "Copiado" : "Copiar link"}
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-white/42">
              Use um link por campanha, origem ou criativo. É assim que o Origem
              Ads começa a entender de onde vêm suas conversas.
            </p>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 shadow-[0_16px_40px_rgba(0,0,0,0.22)]">
              <p className="text-[11px] uppercase tracking-[0.2em] text-emerald-300/70">
                Rota 1
              </p>

              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                Começar a coletar agora
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/65">
                Use esse link no anúncio, botão, bio ou canal que você quer
                acompanhar. É assim que os primeiros sinais começam a aparecer.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-emerald-400 px-6 text-base font-semibold text-black transition hover:bg-emerald-300"
                >
                  {copied ? "Link copiado" : "Copiar link"}
                </button>

                <button
                  type="button"
                  onClick={handleOpenDetails}
                  className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] px-6 text-base font-medium text-white/82 transition hover:bg-white/[0.07]"
                >
                  Abrir detalhes
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 shadow-[0_16px_40px_rgba(0,0,0,0.22)]">
              <p className="text-[11px] uppercase tracking-[0.2em] text-amber-200/70">
                Rota 2
              </p>

              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                Auditar o que você já investiu
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/65">
                Conecte suas campanhas para começar a revisar criativos, sinais
                e desperdício com base no seu histórico, sem precisar esperar
                novos cliques chegarem.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleAuditHistory}
                  className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-white px-6 text-base font-semibold text-black transition hover:bg-white/90"
                >
                  Auditar histórico
                </button>

                <button
                  type="button"
                  onClick={handleCreateAnother}
                  className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] px-6 text-base font-medium text-white/82 transition hover:bg-white/[0.07]"
                >
                  Criar outro link
                </button>
              </div>
            </div>
          </section>

          <div className="text-center">
            <p className="text-sm text-white/44">
              Você pode seguir pelos dois caminhos. O link coleta sinais novos.
              A auditoria ajuda a enxergar o que já vinha acontecendo.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}