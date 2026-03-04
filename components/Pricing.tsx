export default function Pricing() {
  return (
    <section className="py-28 text-center px-6 max-w-6xl mx-auto">
      <h2 className="text-4xl font-bold">Comece a escalar anúncios certos</h2>

      <div className="grid md:grid-cols-2 gap-10 mt-16">
        <div className="bg-white/5 backdrop-blur-lg p-10 rounded-2xl border border-blue-500/10 text-left">
          <h3 className="text-2xl font-bold">Starter</h3>

          <p className="text-5xl mt-6 font-bold">R$200</p>

          <p className="text-gray-400">/ mês</p>

          <ul className="mt-6 space-y-3 text-gray-400">
            <li>Até 50 anúncios</li>
            <li>Insights automáticos</li>
            <li>Dashboard ROI</li>
          </ul>
        </div>

        <div className="bg-gradient-to-b from-blue-600/20 to-blue-900/20 p-10 rounded-2xl border border-blue-400 text-left premium-glow">
          <h3 className="text-2xl font-bold">Pro</h3>

          <p className="text-5xl mt-6 font-bold">R$400</p>

          <p className="text-gray-300">/ mês</p>

          <ul className="mt-6 space-y-3 text-gray-300">
            <li>Até 300 anúncios</li>
            <li>Insights avançados</li>
            <li>Histórico completo</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
