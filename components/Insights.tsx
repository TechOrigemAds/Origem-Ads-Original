export default function Insights() {
  return (
    <section className="py-24 text-center px-6">
      <h2 className="text-4xl font-bold">Insights automáticos que viram decisão</h2>

      <div className="grid md:grid-cols-3 gap-8 mt-16 max-w-6xl mx-auto text-left">
        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <p className="text-sm text-gray-400">Alerta de escala</p>
          <h3 className="text-xl font-semibold mt-2 text-profit">Criativo 3 com ROI 3.2x</h3>
          <p className="mt-3 text-gray-300">Volume consistente e boa taxa de aprovação nos últimos 7 dias.</p>
        </div>

        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <p className="text-sm text-gray-400">Alerta de risco</p>
          <h3 className="text-xl font-semibold mt-2 text-loss">Criativo 7 com ROI 0.7x</h3>
          <p className="mt-3 text-gray-300">Queda de retorno e tendência de prejuízo em janela de 30 dias.</p>
        </div>

        <div className="bg-card p-6 rounded-xl border border-slate-700/80">
          <p className="text-sm text-gray-400">Ajuste recomendado</p>
          <h3 className="text-xl font-semibold mt-2 text-yellow-400">Criativo 4 com ROI 1.6x</h3>
          <p className="mt-3 text-gray-300">Há margem para otimizar segmentação e elevar o retorno total.</p>
        </div>
      </div>
    </section>
  );
}
