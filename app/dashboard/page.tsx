"use client";

import { useEffect, useState } from "react";
import DecisionBanner from "@/components/dashboard/DecisionBanner";
import DecisionRadar from "@/components/dashboard/DecisionRadar";
import KpiStrip from "@/components/dashboard/KpiStrip";
import DecisionTable from "@/components/dashboard/DecisionTable";
import InsightFeed from "@/components/dashboard/InsightFeed";

type ApiResponse = {
  summary: {
    total_spend: number;
    total_revenue: number;
    total_profit: number;
    avg_roas: number;
  };
  zones: {
    money_leak: number;
    losing_money: number;
    keep_watching: number;
    scale_opportunity: number;
  };
  headline: {
    primary: string;
    secondary: string;
    estimated_impact: number | null;
  };
  ads: Array<{
    ad_id: string;
    campaign_id: string;
    spend: number;
    revenue: number;
    profit: number;
    roas: number;
  }>;
  insights: Array<{
    ad_id: string;
    radar_zone: string;
    decision: string;
    reason: string;
  }>;
};

export default function Dashboard() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/radar", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch(() => {
        setError("Erro ao carregar dados do painel.");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <div className="text-zinc-400 text-center py-16">Carregando painel...</div>;
  }
  if (error || !data) {
    return <div className="text-rose-400 text-center py-16">{error || "Erro ao carregar dados."}</div>;
  }

  return (
    <main className="max-w-5xl mx-auto px-2 py-8">
      <DecisionBanner
        primary={data.headline.primary}
        secondary={data.headline.secondary}
        estimatedImpact={data.headline.estimated_impact}
      />
      <DecisionRadar
        zones={data.zones}
        selected={selectedZone}
        onSelect={setSelectedZone}
      />
      <KpiStrip
        totalSpend={data.summary.total_spend}
        totalRevenue={data.summary.total_revenue}
        totalProfit={data.summary.total_profit}
        avgRoas={data.summary.avg_roas}
        totalAds={data.ads.length}
      />
      <DecisionTable
        ads={data.ads}
        insights={data.insights}
        filterZone={selectedZone}
      />
      <InsightFeed insights={data.insights} />
    </main>
  );
}

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setErrorMessage("Sessão inválida ou sem acesso ao tenant.");
        } else {
          setErrorMessage("Falha ao carregar o dashboard agora. Tente novamente.");
        }

        setAds([]);
        return;
      }

      setAds(Array.isArray(payload?.cards) ? payload.cards : []);
    } catch {
      setAds([]);
      setErrorMessage("Erro de conexão ao carregar o dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAds();
  }, []);

  useEffect(() => {
    const context = readTrialContext();
    setDaysOnTrial(context.daysOnTrial);

    const shouldShowUpsell = context.daysOnTrial >= 5;
    setShowUpsell(shouldShowUpsell);

    if (shouldShowUpsell) {
      trackFunnelEvent("upsell_seen", {
        surface: "dashboard",
        days_on_trial: context.daysOnTrial,
        selected_plan: context.selectedPlan ?? "none",
      });
    }
  }, []);

  const scaleAds = ads.filter((a) => a.decision?.toUpperCase() === "SCALE").length;
  const reduceAds = ads.filter((a) => a.decision?.toUpperCase() === "REDUCE").length;
  const maintainAds = ads.filter((a) => a.decision?.toUpperCase() === "MAINTAIN").length;

  const avgRoas = ads.reduce((sum, ad) => sum + (ad.roas_30d || 0), 0) / (ads.length || 1);

  if (loading) {
    return <div className="p-10 text-white">Carregando dashboard...</div>;
  }

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-red-500/10 p-6">
          <h1 className="text-2xl font-bold">Dashboard indisponível</h1>
          <p className="mt-3 text-red-200">{errorMessage}</p>
          <div className="mt-5 flex gap-3">
            <Link href="/login" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
              Ir para login
            </Link>
            <button
              onClick={loadAds}
              className="rounded-lg border border-slate-500 px-4 py-2 text-slate-200"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <h1 className="mb-8 text-3xl font-bold">Origem Ads Dashboard</h1>

      <div className="mb-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card title="ROAS médio" value={avgRoas.toFixed(2) + "x"} />
        <Card title="Escalar" value={scaleAds} color="green" />
        <Card title="Manter" value={maintainAds} color="yellow" />
        <Card title="Reduzir" value={reduceAds} color="red" />
      </div>

      {showUpsell ? (
        <div className="mb-8">
          <UpsellProCard daysOnTrial={Math.max(1, daysOnTrial)} />
        </div>
      ) : null}

      <section className="mb-8 md:hidden">
        <h2 className="mb-3 text-lg font-semibold">Decisoes recomendadas</h2>
        <div className="space-y-3">
          {ads.length === 0 ? (
            <p className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">
              Nenhum dado encontrado para este tenant ainda.
            </p>
          ) : (
            ads.slice(0, 6).map((ad) => (
              <DecisionCard
                key={ad.ad_id}
                adName={ad.ad_name ?? `Ad ${ad.ad_id.slice(0, 8)}`}
                roi={ad.roas_30d ?? 0}
                sales={ad.total_sales ?? 0}
                decision={ad.decision}
                confidence={ad.confidence}
                reason={getDecisionReason(ad)}
              />
            ))
          )}
        </div>
      </section>

      <div className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Ads Performance</h2>
          <button
            onClick={loadAds}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200"
          >
            Atualizar
          </button>
        </div>

        {ads.length === 0 ? (
          <p className="py-10 text-slate-300">Nenhum dado encontrado para este tenant ainda.</p>
        ) : (
          <table className="hidden w-full text-left md:table">
            <thead className="border-b border-slate-700 text-slate-400">
              <tr>
                <th className="py-3">Ad ID</th>
                <th>Nome</th>
                <th>ROAS</th>
                <th>Sales</th>
                <th>Decision</th>
                <th>Confianca</th>
                <th>Explicacao</th>
              </tr>
            </thead>

            <tbody>
              {ads.map((ad) => (
                <tr key={ad.ad_id} className="border-b border-slate-700">
                  <td className="py-3">{ad.ad_id.slice(0, 8)}</td>
                  <td>{ad.ad_name ?? "Anúncio"}</td>
                  <td>{ad.roas_30d?.toFixed(2)}x</td>
                  <td>{ad.total_sales}</td>
                  <td>
                    <DecisionBadge decision={ad.decision} />
                  </td>
                  <td>
                    <ConfidenceIndicator confidence={ad.confidence} />
                  </td>
                  <td className="max-w-[320px] text-sm text-slate-300">{getDecisionReason(ad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Card({
  title,
  value,
  color,
}: {
  title: string;
  value: string | number;
  color?: "green" | "red" | "yellow";
}) {
  const colorMap: Record<"green" | "red" | "yellow", string> = {
    green: "text-green-400",
    red: "text-red-400",
    yellow: "text-yellow-400",
  };

  const colorClass = color ? colorMap[color] : "";

  return (
    <div className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
      <p className="mb-2 text-sm text-slate-400">{title}</p>
      <p className={`text-3xl font-bold ${colorClass}`}>{value}</p>
    </div>
  );
}

function DecisionBadge({ decision }: { decision: string }) {
  const styles: Record<string, string> = {
    SCALE: "bg-green-500/20 text-green-400",
    MAINTAIN: "bg-yellow-500/20 text-yellow-400",
    REDUCE: "bg-red-500/20 text-red-400",
  };

  const normalizedDecision = decision?.toUpperCase?.() ?? "REDUCE";

  return (
    <span className={`rounded-full px-3 py-1 text-sm ${styles[normalizedDecision] ?? styles.REDUCE}`}>
      {normalizedDecision}
    </span>
  );
}

function getDecisionReason(ad: Decision): string {
  const roi = ad.roas_30d ?? 0;
  const sales = ad.total_sales ?? 0;

  if (roi >= 2.5 && sales >= 8) {
    return `ROI ${roi.toFixed(2)}x com ${sales} vendas consistentes nos ultimos 7 dias.`;
  }

  if (roi >= 1.2) {
    return `ROI ${roi.toFixed(2)}x em zona de ajuste; revisar criativo e segmentacao antes de escalar.`;
  }

  return `ROI ${roi.toFixed(2)}x com ${sales} vendas. Recomendado pausar para proteger margem.`;
}
