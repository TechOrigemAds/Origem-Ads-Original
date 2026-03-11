"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import DecisionBanner from "@/components/dashboard/DecisionBanner";
import DecisionRadar from "@/components/dashboard/DecisionRadar";
import DecisionTable from "@/components/dashboard/DecisionTable";
import InsightFeed from "@/components/dashboard/InsightFeed";
import KpiStrip from "@/components/dashboard/KpiStrip";
import { getDashboardCopy } from "@/lib/dashboard/dashboardCopy";
import { getSupabaseBrowserClient } from "@/lib/supabase";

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
    confidence_score?: number;
  }>;
  error?: string;
};

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export default function Dashboard() {
  const copy = getDashboardCopy("pt");
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setError("Faça login para acessar seu dashboard.");
        setData(null);
        return;
      }

      let resolvedTenant = window.localStorage.getItem("origem_active_tenant_id")?.trim() ?? "";

      if (!resolvedTenant || !isValidUuid(resolvedTenant)) {
        const { data: rpcTenant } = await supabase.rpc("get_user_tenant");
        const candidate = typeof rpcTenant === "string" ? rpcTenant.trim() : "";
        resolvedTenant = isValidUuid(candidate) ? candidate : "";
      }

      if (!resolvedTenant) {
        setError("Não foi possível identificar seu tenant.");
        setData(null);
        return;
      }

      setTenantId(resolvedTenant);
      window.localStorage.setItem("origem_active_tenant_id", resolvedTenant);

      const response = await fetch(`/api/radar?tenant_id=${encodeURIComponent(resolvedTenant)}`, {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "x-tenant-id": resolvedTenant,
        },
      });

      const json = (await response.json().catch(() => null)) as ApiResponse | null;

      if (!response.ok || !json) {
        setError(json?.error || copy.states.dashboardError);
        setData(null);
        return;
      }

      setData(json);
    } catch {
      setError(copy.states.dashboardError);
    } finally {
      setLoading(false);
    }
  }, [copy.states.dashboardError, supabase]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <div className="py-16 text-center text-zinc-400">{copy.states.loading}</div>;
  }

  if (error || !data) {
    return (
      <div className="py-16 text-center text-rose-400">
        <p>{error || copy.states.dashboardError}</p>
        <div className="mt-4 flex items-center justify-center gap-3">
          <button onClick={load} className="rounded bg-zinc-800 px-3 py-2 text-zinc-200">
            {copy.actions.retry}
          </button>
          <Link href="/dashboard/ads" className="rounded border border-zinc-700 px-3 py-2 text-zinc-300">
            Ir para integrações
          </Link>
        </div>
      </div>
    );
  }

  const quickActions = [
    { zone: "money_leak", label: copy.quickActions.fixLeak },
    { zone: "scale_opportunity", label: copy.quickActions.increaseBudget },
    { zone: "keep_watching", label: copy.quickActions.justObserve },
  ];

  const wowPhrase = data.zones.money_leak > 0
    ? copy.wow.moneyLeak.replace("{count}", String(data.zones.money_leak))
    : copy.wow.clean;

  const hasNoAttribution = data.ads.length === 0;

  return (
    <main className="mx-auto max-w-6xl px-3 py-8">
      <DecisionBanner
        primary={data.headline.primary}
        secondary={data.headline.secondary}
        estimatedImpact={data.headline.estimated_impact}
      />

      <p className="mb-4 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-sm text-blue-100">{wowPhrase}</p>

      <div className="mb-4 flex flex-wrap gap-2">
        {quickActions.map((action) => (
          <button
            key={action.zone}
            onClick={() => setSelectedZone(action.zone)}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200"
          >
            {action.label}
          </button>
        ))}
        <button
          onClick={() => setSelectedZone(null)}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-300"
        >
          {copy.quickActions.clear}
        </button>
      </div>

      {hasNoAttribution ? (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-amber-100">
          <p className="font-semibold">{copy.states.noAttributionTitle}</p>
          <p className="mt-1 text-sm">{copy.states.noAttributionHint}</p>
        </div>
      ) : null}

      <DecisionRadar zones={data.zones} selected={selectedZone} onSelect={setSelectedZone} />

      <DecisionTable ads={data.ads} insights={data.insights} filterZone={selectedZone} />

      <KpiStrip
        totalSpend={data.summary.total_spend}
        totalRevenue={data.summary.total_revenue}
        totalProfit={data.summary.total_profit}
        avgRoas={data.summary.avg_roas}
        totalAds={data.ads.length}
      />

      <InsightFeed insights={data.insights} />

      {tenantId ? <p className="mt-6 text-center text-xs text-zinc-500">tenant: {tenantId}</p> : null}
    </main>
  );
}
