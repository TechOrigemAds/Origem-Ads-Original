import type { CSSProperties } from "react";

const weeklyChart = [
  { label: "Seg", value: 38 },
  { label: "Ter", value: 52 },
  { label: "Qua", value: 46 },
  { label: "Qui", value: 68 },
  { label: "Sex", value: 74 },
  { label: "Sáb", value: 64 },
  { label: "Dom", value: 82 },
];

export default function DashboardPreview() {
  return (
    <section className="max-w-6xl mx-auto px-6 pb-24 -mt-8">
      <div className="premium-glow animate-glow-pulse float-soft bg-[#0F172A] p-8 rounded-2xl shadow-2xl border border-blue-500/20">
        <div className="grid md:grid-cols-3 gap-4 mb-8 text-left">
          <div className="bg-white/5 border border-blue-500/15 rounded-xl p-4">
            <p className="text-gray-400 text-sm">Receita 30d</p>
            <p className="text-3xl font-bold text-white mt-2">R$18.420</p>
          </div>

          <div className="bg-white/5 border border-blue-500/15 rounded-xl p-4">
            <p className="text-gray-400 text-sm">Crescimento</p>
            <p className="text-3xl font-bold text-profit mt-2">+86%</p>
          </div>

          <div className="bg-white/5 border border-blue-500/15 rounded-xl p-4">
            <p className="text-gray-400 text-sm">ROI médio</p>
            <p className="text-3xl font-bold text-blue-400 mt-2">3.2x</p>
          </div>
        </div>

        <div className="mb-8 bg-white/5 border border-blue-500/15 rounded-xl p-4 text-left">
          <p className="text-sm text-gray-400">Performance (7 dias)</p>

          <div className="h-32 mt-4 flex items-end gap-3">
            {weeklyChart.map((point, index) => (
              <div key={point.label} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <div
                  className="w-full max-w-10 rounded-t-md bg-gradient-to-t from-blue-700 to-blue-400 bar-grow"
                  style={
                    {
                      "--bar-height": `${point.value}%`,
                      animationDelay: `${0.15 + index * 0.08}s`,
                    } as CSSProperties
                  }
                />

                <span className="text-xs text-gray-400">{point.label}</span>
              </div>
            ))}
          </div>
        </div>

        <table className="w-full text-left">
          <thead className="text-gray-400">
            <tr>
              <th className="pb-4">Anúncio</th>
              <th className="pb-4">ROI</th>
              <th className="pb-4">Vendas</th>
              <th className="pb-4">Decisão</th>
            </tr>
          </thead>

          <tbody className="text-lg">
            <tr className="border-t border-slate-700/80">
              <td className="py-3">Criativo 3</td>
              <td className="text-profit font-bold py-3">3.2x</td>
              <td className="py-3">12</td>
              <td className="text-profit py-3">Escalar</td>
            </tr>

            <tr className="border-t border-slate-700/80">
              <td className="py-3">Anúncio A</td>
              <td className="text-warning py-3">1.6x</td>
              <td className="py-3">7</td>
              <td className="text-warning py-3">Ajustar</td>
            </tr>

            <tr className="border-t border-slate-700/80">
              <td className="py-3">Banner 2</td>
              <td className="text-loss py-3">0.7x</td>
              <td className="py-3">4</td>
              <td className="text-loss py-3">Pausar</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
