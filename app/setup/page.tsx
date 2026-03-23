import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

export default function SetupPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ProductNav mode="activation" />

        <section className="overflow-hidden rounded-[32px] border border-slate-800/80 bg-slate-950/70 px-6 py-10 shadow-[0_24px_80px_rgba(2,6,23,0.45)] sm:px-10 sm:py-12">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-cyan-200/80">
              Ativação
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Primeiro link
            </h1>

            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Seu radar começa aqui
            </p>

            <div className="mt-5 inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300">
              Leva 2 min
            </div>
          </div>

          <div className="mx-auto mt-10 max-w-md">
            <div className="rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.14),_rgba(15,23,42,0.18)_40%,_rgba(2,6,23,0.95)_100%)] p-6 shadow-[0_24px_60px_rgba(2,6,23,0.35)]">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200">
                  Meta
                </span>

                <span className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                  Preview
                </span>
              </div>

              <div className="mt-6">
                <p className="text-sm text-slate-400">Campanha A</p>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                    Cliques
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">12</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                    Conversas
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white">4</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {["Link", "Cliques", "Conversas", "Radar"].map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/dashboard/tracking-links/new"
              className="inline-flex min-w-[170px] items-center justify-center rounded-xl bg-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-110"
            >
              Criar link
            </Link>

            <Link
              href="/dashboard/tracking-links"
              className="inline-flex min-w-[170px] items-center justify-center rounded-xl border border-white/15 bg-white/[0.03] px-5 py-3 text-sm font-medium text-white transition hover:border-white/25 hover:bg-white/[0.05]"
            >
              Ver links
            </Link>
          </div>

          <div className="mt-5 text-center">
            <Link
              href="/dashboard"
              className="text-sm text-slate-400 transition hover:text-white"
            >
              Depois
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}