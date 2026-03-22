import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { journeyCopy } from "@/lib/copy/journeyCopy";

export default function SetupPage() {
  const copy = journeyCopy.setup;

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-blue-200">
            {copy.eyebrow}
          </p>

          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
            {copy.title}
          </h1>

          <p className="mt-3 max-w-2xl text-sm text-slate-300">
            {copy.subtitle}
          </p>

          <div className="mt-6 overflow-hidden rounded-full bg-white/10">
            <div className="h-2 w-1/3 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {copy.points.map((item, index) => (
              <div
                key={item}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
              >
                <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
                  0{index + 1}
                </p>
                <p className="mt-3 text-sm text-white">{item}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-5">
            <p className="text-sm font-semibold text-cyan-200">
              O próximo passo certo não é abrir o dashboard vazio.
            </p>
            <p className="mt-2 text-sm text-slate-100">
              Primeiro você cria os links rastreáveis que vão alimentar o radar.
              Depois acompanha tudo na tabela de tracking e só então usa o dashboard
              com base real.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/dashboard/tracking-links/new"
              className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:brightness-110"
            >
              {copy.primaryCtaLabel}
            </Link>

            <Link
              href="/dashboard/tracking-links"
              className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white transition hover:border-white/30"
            >
              {copy.secondaryCtaLabel}
            </Link>

            <Link
              href="/connect-ads"
              className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white transition hover:border-white/30"
            >
              Conectar contas depois
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}