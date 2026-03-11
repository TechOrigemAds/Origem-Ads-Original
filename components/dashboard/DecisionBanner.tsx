import React from "react";

type Props = {
  primary: string;
  secondary: string;
  estimatedImpact: number | null;
};

export default function DecisionBanner({ primary, secondary, estimatedImpact }: Props) {
  return (
    <section className="bg-gradient-to-r from-zinc-900 to-zinc-800 rounded-xl p-6 mb-4 text-white shadow-lg">
      <h1 className="text-2xl font-bold mb-1">{primary || "Tudo certo por aqui"}</h1>
      {secondary && <h2 className="text-lg text-zinc-300 mb-2">{secondary}</h2>}
      {estimatedImpact !== null && (
        <div className="text-sm text-rose-400 font-semibold">
          {estimatedImpact < 0
            ? `Prejuízo estimado: R$ ${Math.abs(estimatedImpact).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
            : null}
        </div>
      )}
    </section>
  );
}
