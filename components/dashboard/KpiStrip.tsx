import React from "react";

type Props = {
  totalSpend: number;
  totalRevenue: number;
  totalProfit: number;
  avgRoas: number;
  totalAds: number;
};

function formatCurrency(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

export default function KpiStrip({ totalSpend, totalRevenue, totalProfit, avgRoas, totalAds }: Props) {
  return (
    <div className="flex gap-4 mb-4">
      <div className="flex-1 bg-zinc-900 rounded-lg p-4 text-center">
        <div className="text-zinc-400 text-xs mb-1">Investido</div>
        <div className="text-lg font-bold">{formatCurrency(totalSpend)}</div>
      </div>
      <div className="flex-1 bg-zinc-900 rounded-lg p-4 text-center">
        <div className="text-zinc-400 text-xs mb-1">Vendas</div>
        <div className="text-lg font-bold">{formatCurrency(totalRevenue)}</div>
      </div>
      <div className="flex-1 bg-zinc-900 rounded-lg p-4 text-center">
        <div className="text-zinc-400 text-xs mb-1">Lucro</div>
        <div className="text-lg font-bold">{formatCurrency(totalProfit)}</div>
      </div>
      <div className="flex-1 bg-zinc-900 rounded-lg p-4 text-center">
        <div className="text-zinc-400 text-xs mb-1">Resultado</div>
        <div className="text-lg font-bold">{avgRoas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
      </div>
      <div className="flex-1 bg-zinc-900 rounded-lg p-4 text-center">
        <div className="text-zinc-400 text-xs mb-1">Anúncios</div>
        <div className="text-lg font-bold">{totalAds}</div>
      </div>
    </div>
  );
}
