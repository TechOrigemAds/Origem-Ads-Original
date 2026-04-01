"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function FirstSignalPage() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleCreateLink() {
    if (loading) return;
    setLoading(true);

    try {
      await fetch("/api/tracking-links", {
        method: "POST",
      });

    router.push("/first-link-ready");    } catch (error) {
      console.error(error);
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#09111f] text-white">
      <style jsx>{`
        @keyframes radarSweep {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes pulseSoft {
          0%, 100% {
            opacity: 0.35;
            transform: scale(1);
          }
          50% {
            opacity: 0.7;
            transform: scale(1.04);
          }
        }

        @keyframes floatSignal {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-6px);
          }
        }

        .radar-sweep {
          animation: radarSweep 5.5s linear infinite;
        }

        .pulse-soft {
          animation: pulseSoft 2.8s ease-in-out infinite;
        }

        .float-signal {
          animation: floatSignal 3.2s ease-in-out infinite;
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/5 blur-[140px]" />
        <div className="absolute right-[12%] top-[18%] h-48 w-48 rounded-full bg-cyan-400/5 blur-[100px]" />
        <div className="absolute bottom-[10%] left-[10%] h-56 w-56 rounded-full bg-emerald-400/5 blur-[100px]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl items-center justify-center px-6 py-16">
        <div className="grid w-full items-center gap-16 md:grid-cols-[1fr_1.1fr]">
          <section className="space-y-8 text-center md:text-left">
            <div className="space-y-4">
              <p className="text-[11px] uppercase tracking-[0.24em] text-white/35">
                Origem Ads
              </p>

              <h1 className="max-w-xl text-4xl font-semibold tracking-tight md:text-6xl">
                Seu primeiro sinal começa aqui.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-white/60 md:text-lg">
                Assim que alguém clicar no seu link, você começa a ver o que funciona.
              </p>

              <p className="pt-2 text-[11px] font-medium uppercase tracking-[0.24em] text-emerald-300/80">
                Tudo começa com um link de rastreamento
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <span className="rounded-full border border-emerald-400/15 bg-emerald-400/5 px-4 py-2 text-xs font-medium text-emerald-300/80">
                Escalar
              </span>
              <span className="rounded-full border border-amber-400/15 bg-amber-400/5 px-4 py-2 text-xs font-medium text-amber-300/70">
                Ajustar
              </span>
              <span className="rounded-full border border-rose-400/15 bg-rose-400/5 px-4 py-2 text-xs font-medium text-rose-300/70">
                Pausar
              </span>
            </div>

            <div className="mx-auto flex w-full max-w-sm flex-col gap-4 md:mx-0">
              <button
                onClick={handleCreateLink}
                disabled={loading}
                className="group relative overflow-hidden rounded-2xl bg-emerald-400 px-6 py-4 text-lg font-semibold text-black transition hover:bg-emerald-300 disabled:opacity-60"
              >
                <span className="relative z-10 inline-flex items-center gap-2">
                  {loading ? "Criando..." : "Criar meu primeiro link"}
                  <span className="transition-transform group-hover:translate-x-1">→</span>
                </span>
                <div className="absolute inset-0 bg-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
              </button>

              <p className="text-xs text-white/45">
                Você envia esse link nos seus anúncios ou WhatsApp.
              </p>

              <p className="text-xs text-white/28">
                Clique → conversa → decisão
              </p>
            </div>
          </section>

          <section className="flex items-center justify-center">
            <div className="relative h-[360px] w-[360px] md:h-[460px] md:w-[460px]">
              <div className="absolute inset-0 rounded-full border border-emerald-400/10" />
              <div className="absolute inset-10 rounded-full border border-emerald-400/15" />
              <div className="absolute inset-20 rounded-full border border-emerald-400/20" />
              <div className="absolute inset-32 rounded-full border border-emerald-400/20" />

              <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08),transparent_60%)]" />

              <div className="radar-sweep absolute inset-0 rounded-full">
                <div className="absolute left-1/2 top-1/2 h-1/2 w-[2px] origin-bottom -translate-x-1/2 -translate-y-full bg-gradient-to-t from-emerald-400/0 via-emerald-300/30 to-emerald-300/70 shadow-[0_0_30px_rgba(52,211,153,0.25)]" />
              </div>

              <div className="pulse-soft absolute left-[22%] top-[34%] h-2.5 w-2.5 rounded-full bg-emerald-300 shadow-[0_0_16px_rgba(110,231,183,0.7)]" />
              <div className="float-signal absolute right-[20%] top-[28%] h-2 w-2 rounded-full bg-cyan-300/70 shadow-[0_0_14px_rgba(103,232,249,0.55)]" />
              <div className="pulse-soft absolute bottom-[24%] left-[30%] h-2 w-2 rounded-full bg-emerald-400/80 shadow-[0_0_14px_rgba(52,211,153,0.55)]" />
              <div className="float-signal absolute bottom-[32%] right-[24%] h-1.5 w-1.5 rounded-full bg-white/60 shadow-[0_0_10px_rgba(255,255,255,0.35)]" />

              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-full border border-white/8 bg-white/[0.03] px-8 py-10 text-center backdrop-blur-md shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
                  <div className="mx-auto mb-4 h-3 w-3 rounded-full bg-emerald-300 shadow-[0_0_22px_rgba(110,231,183,0.8)]" />
                  <p className="text-sm font-medium text-white/75 md:text-base">
                    Aguardando primeiros sinais
                  </p>
                  <div className="mt-4 flex items-center justify-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/90" />
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/45" />
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/20" />
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 rounded-full border border-white/8 bg-white/[0.03] px-4 py-2 backdrop-blur-md">
                <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-emerald-300/80">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  aguardando primeiros sinais
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}