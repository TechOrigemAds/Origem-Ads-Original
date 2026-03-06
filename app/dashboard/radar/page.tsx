"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ConfidenceIndicator from "@/components/product/ConfidenceIndicator";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type RadarAccount = {
  ad_account_id: string;
  account_ref: string | null;
  account_name: string | null;
  platform: string | null;
  status: string | null;
  investment_30d: number | null;
  revenue_30d: number | null;
  conversions_30d: number | null;
  roi_30d: number | null;
  profit_30d: number | null;
};

type RadarProjection = {
  ad_account_id: string;
  platform: string | null;
  account_name: string | null;
  average_ticket: number | null;
  conversions_7d: number | null;
  revenue_7d: number | null;
  investment_7d: number | null;
  conversions_30d: number | null;
  revenue_30d: number | null;
  investment_30d: number | null;
  projected_conversions_30d: number | null;
  projected_revenue_30d: number | null;
  projected_profit_30d: number | null;
};

type RadarInsight = {
  ad_id: string;
  ad_name: string | null;
  platform: string | null;
  period_start: string | null;
  period_end: string | null;
  decision: string | null;
  confidence: string | null;
  roi_30d: number | null;
  revenue_30d: number | null;
  spend_30d: number | null;
  conversions_30d: number | null;
  gross_profit_30d: number | null;
  insight_type: string | null;
  recommendation: string | null;
  rationale: string | null;
  generated_at: string | null;
};

type RadarResponse = {
  radar?: RadarAccount[];
  projection?: RadarProjection[];
  insights?: RadarInsight[];
  error?: string;
};

type AnalyzeSummary = {
  radar_accounts: number;
  projected_accounts: number;
  insight_items: number;
  total_profit_30d: number;
  total_projected_profit_30d: number;
  by_insight_type: Record<string, number>;
  by_decision: Record<string, number>;
};

type AnalyzeResponse = {
  tenant_id?: string;
  generated_at?: string;
  summary?: AnalyzeSummary;
  highlights?: {
    top_accounts?: Array<{
      ad_account_id: string;
      account_name: string | null;
      platform: string | null;
      roi_30d: number | null;
      profit_30d: number | null;
      revenue_30d: number | null;
      investment_30d: number | null;
    }>;
    top_projections?: Array<{
      ad_account_id: string;
      account_name: string | null;
      platform: string | null;
      projected_revenue_30d: number | null;
      projected_profit_30d: number | null;
      projected_conversions_30d: number | null;
    }>;
    latest_insights?: Array<{
      ad_id: string;
      ad_name: string | null;
      platform: string | null;
      decision: string | null;
      confidence: string | null;
      insight_type: string | null;
      recommendation: string | null;
      generated_at: string | null;
    }>;
  };
  error?: string;
};

const DEFAULT_SUMMARY: AnalyzeSummary = {
  radar_accounts: 0,
  projected_accounts: 0,
  insight_items: 0,
  total_profit_30d: 0,
  total_projected_profit_30d: 0,
  by_insight_type: {},
  by_decision: {},
};

function formatMoney(value: number | null | undefined): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

function formatRatio(value: number | null | undefined): string {
  return `${Number(value ?? 0).toFixed(2)}x`;
}

function decisionBadgeClass(decision: string | null | undefined): string {
  const normalized = decision?.toUpperCase() ?? "OBSERVE";

  if (normalized === "SCALE") {
    return "bg-green-500/20 text-green-300";
  }

  if (normalized === "ADJUST" || normalized === "MAINTAIN") {
    return "bg-amber-500/20 text-amber-300";
  }

  if (normalized === "PAUSE" || normalized === "REDUCE") {
    return "bg-red-500/20 text-red-300";
  }

  return "bg-slate-500/20 text-slate-300";
}

function getApiErrorMessage(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }

  return fallback;
}

export default function DashboardRadarPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [radarData, setRadarData] = useState<RadarResponse | null>(null);
  const [analyzeData, setAnalyzeData] = useState<AnalyzeResponse | null>(null);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      setRadarData(null);
      setAnalyzeData(null);
      setErrorMessage("Faca login para acessar o radar.");
      setLoading(false);
      return;
    }

    try {
      const headers = {
        Authorization: `Bearer ${session.access_token}`,
      };

      const [radarRes, analyzeRes] = await Promise.all([
        fetch("/api/radar?limit=20", {
          method: "GET",
          cache: "no-store",
          headers,
        }),
        fetch("/api/analyze", {
          method: "GET",
          cache: "no-store",
          headers,
        }),
      ]);

      const [radarPayload, analyzePayload] = await Promise.all([
        radarRes.json().catch(() => null),
        analyzeRes.json().catch(() => null),
      ]);

      if (!radarRes.ok) {
        setRadarData(null);
        setAnalyzeData(null);
        setErrorMessage(getApiErrorMessage(radarPayload, "Falha ao carregar /api/radar."));
        return;
      }

      if (!analyzeRes.ok) {
        setRadarData(null);
        setAnalyzeData(null);
        setErrorMessage(getApiErrorMessage(analyzePayload, "Falha ao carregar /api/analyze."));
        return;
      }

      setRadarData((radarPayload ?? null) as RadarResponse | null);
      setAnalyzeData((analyzePayload ?? null) as AnalyzeResponse | null);
    } catch {
      setRadarData(null);
      setAnalyzeData(null);
      setErrorMessage("Erro de conexao ao carregar o radar.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadRadar();
  }, [loadRadar]);

  if (loading) {
    return <div className="p-10 text-white">Carregando radar...</div>;
  }

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-red-500/10 p-6">
          <h1 className="text-2xl font-bold">Radar indisponivel</h1>
          <p className="mt-3 text-red-200">{errorMessage}</p>
          <div className="mt-5 flex gap-3">
            <Link href="/login" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
              Ir para login
            </Link>
            <button
              onClick={loadRadar}
              className="rounded-lg border border-slate-500 px-4 py-2 text-slate-200"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  const summary = analyzeData?.summary ?? DEFAULT_SUMMARY;
  const topAccounts = analyzeData?.highlights?.top_accounts ?? [];
  const topProjections = analyzeData?.highlights?.top_projections ?? [];
  const insights = radarData?.insights ?? [];

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-slate-400">Radar analitico</p>
            <h1 className="mt-1 text-3xl font-bold">Dashboard Radar</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200">
              Voltar ao dashboard
            </Link>
            <button
              onClick={loadRadar}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200"
            >
              Atualizar
            </button>
          </div>
        </div>

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard title="Lucro total 30d" value={formatMoney(summary.total_profit_30d)} />
          <SummaryCard
            title="Lucro projetado 30d"
            value={formatMoney(summary.total_projected_profit_30d)}
          />
          <SummaryCard title="Contas no radar" value={summary.radar_accounts} />
          <SummaryCard title="Itens de insight" value={summary.insight_items} />
        </section>

        <section className="mb-8 grid gap-6 lg:grid-cols-2">
          <article className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
            <h2 className="text-lg font-semibold">Top contas (highlight)</h2>
            <div className="mt-4 space-y-3">
              {topAccounts.length === 0 ? (
                <p className="text-sm text-slate-300">Sem contas em destaque no momento.</p>
              ) : (
                topAccounts.map((row) => (
                  <div
                    key={row.ad_account_id}
                    className="rounded-lg border border-slate-700 bg-slate-900/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-100">
                          {row.account_name ?? `Conta ${row.ad_account_id.slice(0, 8)}`}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{row.platform ?? "plataforma"}</p>
                      </div>
                      <span className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-200">
                        ROI {formatRatio(row.roi_30d)}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <p className="text-slate-300">Lucro: {formatMoney(row.profit_30d)}</p>
                      <p className="text-slate-300">Receita: {formatMoney(row.revenue_30d)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>

          <article className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
            <h2 className="text-lg font-semibold">Top projecoes (highlight)</h2>
            <div className="mt-4 space-y-3">
              {topProjections.length === 0 ? (
                <p className="text-sm text-slate-300">Sem projecoes em destaque no momento.</p>
              ) : (
                topProjections.map((row) => (
                  <div
                    key={row.ad_account_id}
                    className="rounded-lg border border-slate-700 bg-slate-900/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-100">
                          {row.account_name ?? `Conta ${row.ad_account_id.slice(0, 8)}`}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{row.platform ?? "plataforma"}</p>
                      </div>
                      <span className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-200">
                        Conv. {Number(row.projected_conversions_30d ?? 0).toFixed(0)}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <p className="text-slate-300">Lucro proj.: {formatMoney(row.projected_profit_30d)}</p>
                      <p className="text-slate-300">Receita proj.: {formatMoney(row.projected_revenue_30d)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>
        </section>

        <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
          <h2 className="text-lg font-semibold">Insights recentes</h2>
          <div className="mt-4 space-y-3">
            {insights.length === 0 ? (
              <p className="text-sm text-slate-300">Nenhum insight recente para este tenant.</p>
            ) : (
              insights.map((insight) => (
                <article key={`${insight.ad_id}-${insight.generated_at ?? "now"}`} className="rounded-lg border border-slate-700 bg-slate-900/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-100">
                        {insight.ad_name ?? `Ad ${insight.ad_id.slice(0, 8)}`}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{insight.platform ?? "plataforma"}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs ${decisionBadgeClass(
                        insight.decision
                      )}`}
                    >
                      {insight.decision?.toUpperCase() ?? "OBSERVE"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-200">
                      {insight.insight_type ?? "unknown"}
                    </span>
                    <span className="rounded-full bg-slate-700 px-2.5 py-1 text-xs text-slate-200">
                      ROI 30d {formatRatio(insight.roi_30d)}
                    </span>
                    <ConfidenceIndicator confidence={insight.confidence} />
                  </div>

                  <p className="mt-3 text-sm text-slate-300">
                    {insight.recommendation ?? insight.rationale ?? "Sem recomendacao disponivel."}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function SummaryCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-slate-800/60 p-5 backdrop-blur">
      <p className="text-sm text-slate-400">{title}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}
