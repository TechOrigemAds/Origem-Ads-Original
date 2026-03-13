import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";

export default function AnalyzingPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-blue-200">Ativação</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Analisando seus dados iniciais</h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300">
            Conexão concluída. Agora o sistema está preparando a primeira leitura para você entrar
            no dashboard com contexto, não em uma tela vazia.
          </p>

          <div className="mt-8 grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">1</p>
              <p className="mt-2 text-sm text-white">Dados conectados</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">2</p>
              <p className="mt-2 text-sm text-white">Primeira leitura em processamento</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">3</p>
              <p className="mt-2 text-sm text-white">Próxima parada: dashboard</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950"
            >
              Ver primeira leitura
            </Link>
            <Link
              href="/setup"
              className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
            >
              Voltar para ativação
            </Link>
            <Link
              href="/help"
              className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
            >
              Abrir ajuda
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
