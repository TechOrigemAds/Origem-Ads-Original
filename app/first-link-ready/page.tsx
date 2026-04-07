"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export default function FirstLinkReadyPage() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  // depois você troca pelo valor real vindo da API / banco / searchParams
  const trackingLink = useMemo(
    () => "https://origemads.com/r/primeiro-sinal-whatsapp",
    []
  );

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

  function handleGoRadar() {
    router.push("/dashboard/radar");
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

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl items-center justify-center px-6 py-16">
        <div className="w-full max-w-3xl space-y-10 text-center">
          {/* Marca discreta */}
          <p className="text-[11px] uppercase tracking-[0.24em] text-white/30">
            Origem Ads
          </p>

          {/* Confirmação */}
          <section className="space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10 shadow-[0_0_40px_rgba(16,185,129,0.14)]">
              <span className="text-2xl text-emerald-300">✓</span>
            </div>

            <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
              Seu primeiro link está pronto.
            </h1>

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-white/60 md:text-lg">
              Agora você já pode usar esse link nos seus anúncios ou no WhatsApp
              para começar a receber sinais reais do que funciona.
            </p>
          </section>

          {/* Card do link */}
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

          {/* Próximos passos */}
          <section className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-5 text-left">
              <p className="text-xs uppercase tracking-[0.18em] text-white/30">
                01
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Coloque esse link no anúncio, no botão ou na origem que você quer rastrear.
              </p>
            </div>

            <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-5 text-left">
              <p className="text-xs uppercase tracking-[0.18em] text-white/30">
                02
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Assim que os primeiros cliques chegarem, os sinais começam a aparecer.
              </p>
            </div>

            <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-5 text-left">
              <p className="text-xs uppercase tracking-[0.18em] text-white/30">
                03
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                O radar transforma esses sinais em decisão: escalar, ajustar ou pausar.
              </p>
            </div>
          </section>

          {/* CTAs */}
          <section className="flex flex-col items-center gap-4 md:flex-row md:justify-center">
            <button
              type="button"
              onClick={handleGoRadar}
              className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-emerald-400 px-8 text-base font-semibold text-black transition hover:bg-emerald-300 md:w-auto md:min-w-[200px]"
            >
              Ver meu radar
            </button>

            <button
              type="button"
              onClick={handleCreateAnother}
              className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] px-8 text-base font-medium text-white/82 transition hover:bg-white/[0.07] md:w-auto md:min-w-[200px]"
            >
              Criar outro link
            </button>
          </section>

          {/* Linha final */}
          <p className="text-xs text-white/28">
            Clique → conversa → decisão
          </p>
        </div>
      </div>
    </main>
  );
}