type Ad = {
  ad_id: string;
  campaign_id: string;
  spend: number;
  revenue: number;
  profit: number;
  roas: number;
};

type Insight = {
  ad_id: string;
  radar_zone: string;
  decision: string;
  reason: string;
};

type Props = {
  ads: Ad[];
  insights: Insight[];
  filterZone?: string | null;
};

const DECISION_LABELS: Record<string, string> = {
  PAUSE: "Parar",
  ADJUST: "Ajustar",
  SCALE: "Aumentar",
  OBSERVE: "Observar",
};

function formatCurrency(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

export default function DecisionTable({ ads, insights, filterZone }: Props) {
  const rows = ads
    .map((ad) => {
      const insight = insights.find((item) => item.ad_id === ad.ad_id);

      return {
        ...ad,
        radar_zone: insight?.radar_zone || "",
        decision: insight?.decision || "",
        reason: insight?.reason || "",
      };
    })
    .filter((row) => !filterZone || row.radar_zone === filterZone);

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-4 py-8 text-center text-sm text-slate-400">
        Nenhum anuncio encontrado para este filtro.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/60">
      <table className="min-w-full text-sm text-zinc-100">
        <thead>
          <tr className="bg-slate-900/90">
            <th className="p-3 text-left">Anuncio</th>
            <th className="p-3 text-left">Campanha</th>
            <th className="p-3 text-right">Investido</th>
            <th className="p-3 text-right">Vendas</th>
            <th className="p-3 text-right">Lucro</th>
            <th className="p-3 text-right">Resultado</th>
            <th className="p-3 text-center">Fazer agora</th>
            <th className="p-3 text-left">Motivo</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.ad_id}
              className="border-b border-slate-800/80 hover:bg-slate-900/70"
            >
              <td className="p-3 font-mono">{row.ad_id.slice(0, 8)}</td>
              <td className="p-3">{row.campaign_id || "-"}</td>
              <td className="p-3 text-right">{formatCurrency(row.spend)}</td>
              <td className="p-3 text-right">{formatCurrency(row.revenue)}</td>
              <td className="p-3 text-right">{formatCurrency(row.profit)}</td>
              <td className="p-3 text-right">
                {row.roas.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </td>
              <td className="p-3 text-center font-bold">
                {DECISION_LABELS[row.decision] || "-"}
              </td>
              <td className="p-3">{row.reason || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
