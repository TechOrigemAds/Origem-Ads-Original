export default function Problem() {
  return (
    <section className="py-24 text-center px-6">
      <h2 className="text-4xl font-bold">
        A maioria dos anunciantes
        escala anúncios errados
      </h2>

      <div className="grid md:grid-cols-3 gap-8 mt-16 max-w-6xl mx-auto">
        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <h3 className="text-xl font-semibold">Dados inflados</h3>
          <p className="mt-3 text-gray-400">
            Plataformas mostram métricas
            que não representam lucro real.
          </p>
        </div>

        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <h3 className="text-xl font-semibold">Falta de clareza</h3>
          <p className="mt-3 text-gray-400">
            Você não sabe quais anúncios
            realmente estão funcionando.
          </p>
        </div>

        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <h3 className="text-xl font-semibold">Escala no escuro</h3>
          <p className="mt-3 text-gray-400">
            Cada aumento de orçamento
            vira um risco.
          </p>
        </div>
      </div>
    </section>
  );
}
