export default function Solution() {
  return (
    <section className="py-24 text-center px-6">
      <h2 className="text-4xl font-bold">Uma camada de decisão acima da plataforma</h2>

      <div className="grid md:grid-cols-3 gap-8 mt-16 max-w-6xl mx-auto">
        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <h3 className="text-xl font-semibold">Conecta seus dados</h3>
          <p className="mt-3 text-gray-400">
            Captura cliques, vendas e custos em um único fluxo confiável.
          </p>
        </div>

        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <h3 className="text-xl font-semibold">Calcula ROI real</h3>
          <p className="mt-3 text-gray-400">
            Mostra performance por anúncio com visão de lucro, não só de vaidade.
          </p>
        </div>

        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <h3 className="text-xl font-semibold">Sugere ação clara</h3>
          <p className="mt-3 text-gray-400">
            Escalar, ajustar ou pausar com confiança baseada em dados.
          </p>
        </div>
      </div>
    </section>
  );
}
