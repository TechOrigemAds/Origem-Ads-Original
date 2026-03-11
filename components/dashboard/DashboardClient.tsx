"use client";

import { useEffect, useState } from "react";
import { dismissDashboardHandoffAction } from "@/app/dashboard/actions";
import { ActivationCard } from "@/components/dashboard/ActivationCard";
import DecisionBanner from "@/components/dashboard/DecisionBanner";
import DecisionRadar from "@/components/dashboard/DecisionRadar";
import DecisionTable from "@/components/dashboard/DecisionTable";
import InsightFeed from "@/components/dashboard/InsightFeed";
import KpiStrip from "@/components/dashboard/KpiStrip";
import { OnboardingHandoffBanner } from "@/components/dashboard/OnboardingHandoffBanner";
import type { ActivationContext } from "@/lib/dashboard/activation-context";
import type { DashboardHandoffContext } from "@/lib/dashboard/handoff-context";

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

type DashboardClientProps = {
  handoff: DashboardHandoffContext;
  activation: ActivationContext;
};

export default function DashboardClient({
  handoff,
  activation,
}: DashboardClientProps) {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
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

  async function handleDismissHandoff() {
    try {
      await dismissDashboardHandoffAction();
      setDismissed(true);
    } catch {
      // Keep banner visible when dismiss persistence fails.
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-zinc-400">Carregando painel...</div>
    );
  }

  if (error || !data) {
    return (
      <div className="py-16 text-center text-rose-400">
        {error || "Erro ao carregar dados."}
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-2 py-8">
      {!dismissed &&
      handoff.shouldShowHandoff &&
      handoff.headline &&
      handoff.summary &&
      handoff.nextAction ? (
        <OnboardingHandoffBanner
          headline={handoff.headline}
          summary={handoff.summary}
          nextAction={handoff.nextAction}
          confidenceLevel={handoff.confidenceLevel}
          onDismiss={handleDismissHandoff}
        />
      ) : null}

      {activation.bestAd && activation.recommendation ? (
        <ActivationCard
          adId={activation.bestAd.ad_id}
          campaignId={activation.bestAd.campaign_id}
          roas={activation.bestAd.roas}
          profit={activation.bestAd.profit}
          revenueSnapshot={activation.bestAd.revenue}
          spendSnapshot={activation.bestAd.spend}
          recommendation={activation.recommendation}
          goal={activation.goal}
          confidence={handoff.confidenceLevel}
        />
      ) : null}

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
