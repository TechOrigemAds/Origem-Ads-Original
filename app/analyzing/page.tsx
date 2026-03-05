import Link from "next/link";

export default function AnalyzingPage() {
  return (
    <main className="min-h-screen bg-[#050b18] px-6 py-12 text-slate-100">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-slate-700/70 bg-[#0d1528] p-8 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
        <p className="text-xs uppercase tracking-[0.08em] text-blue-200">Onboarding</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Analisando seus dados iniciais</h1>
        <p className="mt-3 text-sm text-slate-300">
          Conexao concluida. Estamos preparando seu first insight agora.
        </p>

        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900"
        >
          Ver first insight
        </Link>
      </div>
    </main>
  );
}
