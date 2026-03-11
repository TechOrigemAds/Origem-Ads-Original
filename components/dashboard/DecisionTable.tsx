import { getDashboardCopy, type DashboardLocale } from "@/lib/dashboard/dashboardCopy";
import { formatCurrency, formatPercent } from "@/lib/dashboard/dashboardFormatters";
import { confidenceLabel, decisionLabel, DECISION_COLOR, ZONE_PRIORITY } from "@/lib/dashboard/dashboardMaps";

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
  confidence_score?: number;
};

type Props = {
  ads: Ad[];
  insights: Insight[];
  filterZone?: string | null;
  locale?: DashboardLocale;
};

const demoRow = {
  ad_id: "demo-ad-1",
  spend: 128,
  profit: -64,
  decision: "PAUSE",
  reason: "Este é um exemplo até sua integração enviar dados reais.",
  confidence_score: 0.78,
};

export default function DecisionTable({ ads, insights, filterZone, locale = "pt" }: Props) {
  const copy = getDashboardCopy(locale);

  const rows = ads
    .map((ad) => {
      const insight = insights.find((i) => i.ad_id === ad.ad_id);
      const impact = Number(ad.profit ?? 0);

      return {
        ad,
        radar_zone: insight?.radar_zone || "keep_watching",
        decision: (insight?.decision || "OBSERVE").toUpperCase(),
        reason: insight?.reason || "Sem motivo disponível.",
        confidence_score: Number(insight?.confidence_score ?? 0),
        impact,
      };
    })
    .filter((row) => !filterZone || row.radar_zone === filterZone)
    .sort((a, b) => {
      const pA = ZONE_PRIORITY.indexOf(a.radar_zone);
      const pB = ZONE_PRIORITY.indexOf(b.radar_zone);
      return (pA === -1 ? 99 : pA) - (pB === -1 ? 99 : pB);
    });

  if (rows.length === 0) {
    return (
      <div className="rounded-lg bg-zinc-900 p-6 text-center text-zinc-300">
        <p>{copy.states.noAdsForFilter}</p>
        <p className="mt-1 text-sm text-zinc-400">{copy.states.noAttributionHint}</p>

        <div className="mt-4 rounded-lg border border-dashed border-zinc-700 bg-zinc-950 p-4 text-left">
          <p className="text-xs uppercase tracking-wider text-amber-300">{copy.states.demoLabel}</p>
          <p className="mt-2 text-sm text-zinc-300">{copy.states.demoHint}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <span>{copy.table.headers.ad}: {demoRow.ad_id}</span>
            <span>{copy.table.headers.actionNow}: {decisionLabel(demoRow.decision, locale)}</span>
            <span>{copy.table.headers.impact}: {formatCurrency(demoRow.profit, locale)}</span>
            <span>{copy.table.headers.confidence}: {formatPercent(demoRow.confidence_score, locale)}</span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">{demoRow.reason}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg bg-zinc-900">
      <table className="min-w-full text-sm text-zinc-100">
        <thead>
          <tr className="bg-zinc-800">
            <th className="p-3 text-left">{copy.table.headers.ad}</th>
            <th className="p-3 text-right">{copy.table.headers.invested}</th>
            <th className="p-3 text-right">{copy.table.headers.profit}</th>
            <th className="p-3 text-center">{copy.table.headers.actionNow}</th>
            <th className="p-3 text-right">{copy.table.headers.impact}</th>
            <th className="p-3 text-center">{copy.table.headers.confidence}</th>
            <th className="p-3 text-left">{copy.table.headers.reason}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.ad.ad_id} className="border-b border-zinc-800 hover:bg-zinc-800">
              <td className="p-3 font-mono">{row.ad.ad_id.slice(0, 10)}</td>
              <td className="p-3 text-right">{formatCurrency(row.ad.spend, locale)}</td>
              <td className="p-3 text-right">{formatCurrency(row.ad.profit, locale)}</td>
              <td className="p-3 text-center">
                <span className={`rounded px-2 py-1 font-bold ${DECISION_COLOR[row.decision] || "bg-zinc-700 text-zinc-200"}`}>
                  {decisionLabel(row.decision, locale)}
                </span>
              </td>
              <td className="p-3 text-right">{formatCurrency(row.impact, locale)}</td>
              <td className="p-3 text-center">
                <span title={confidenceLabel(row.confidence_score, locale)}>
                  {formatPercent(row.confidence_score, locale)}
                </span>
              </td>
              <td className="max-w-[340px] p-3">{row.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
