"use client";

import { useCallback, useEffect, useState } from "react";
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
import type { DashboardOverview } from "@/lib/dashboard/overview";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type DashboardClientProps = {
  handoff: DashboardHandoffContext;
  activation: ActivationContext;
  serverWarning?: string | null;
};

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

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeOverview(payload: unknown): DashboardOverview | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate = payload as Record<string, unknown>;
  const summary = candidate.summary as Record<string, unknown> | undefined;
  const zones = candidate.zones as Record<string, unknown> | undefined;
  const headline = candidate.headline as Record<string, unknown> | undefined;

  if (!summary || !zones || !headline) {
    return null;
  }

  const ads = Array.isArray(candidate.ads)
    ? candidate.ads
        .map((item) => {
          if (!item || typeof item !== "object") {
            return null;
          }

          const row = item as Record<string, unknown>;
          const adId = typeof row.ad_id === "string" ? row.ad_id : "";

          if (!adId) {
            return null;
          }

          return {
            ad_id: adId,
            campaign_id:
              typeof row.campaign_id === "string" ? row.campaign_id : "",
            spend: toNumber(row.spend),
            revenue: toNumber(row.revenue),
            profit: toNumber(row.profit),
            roas: toNumber(row.roas),
          };
        })
        .filter((item): item is DashboardOverview["ads"][number] => item !== null)
    : [];

  const insights = Array.isArray(candidate.insights)
    ? candidate.insights
        .map((item) => {
          if (!item || typeof item !== "object") {
            return null;
          }

          const row = item as Record<string, unknown>;
          const adId = typeof row.ad_id === "string" ? row.ad_id : "";

          if (!adId) {
            return null;
          }

          return {
            ad_id: adId,
            radar_zone:
              typeof row.radar_zone === "string" ? row.radar_zone : "",
            decision: typeof row.decision === "string" ? row.decision : "",
            reason: typeof row.reason === "string" ? row.reason : "",
          };
        })
        .filter(
          (item): item is DashboardOverview["insights"][number] => item !== null
        )
    : [];

  return {
    summary: {
      total_spend: toNumber(summary.total_spend),
      total_revenue: toNumber(summary.total_revenue),
      total_profit: toNumber(summary.total_profit),
      avg_roas: toNumber(summary.avg_roas),
      total_ads: toNumber(summary.total_ads || ads.length),
    },
    zones: {
      money_leak: toNumber(zones.money_leak),
      losing_money: toNumber(zones.losing_money),
      keep_watching: toNumber(zones.keep_watching),
      scale_opportunity: toNumber(zones.scale_opportunity),
    },
    headline: {
      primary:
        typeof headline.primary === "string"
          ? headline.primary
          : "Painel sem resumo",
      secondary: typeof headline.secondary === "string" ? headline.secondary : "",
      estimated_impact:
        headline.estimated_impact === null ||
        headline.estimated_impact === undefined
          ? null
          : toNumber(headline.estimated_impact),
    },
    ads,
    insights,
  };
}

export default function DashboardClient({
  handoff,
  activation,
  serverWarning,
}: DashboardClientProps) {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setData(null);
        setError("Faca login para abrir o dashboard.");
        return;
      }

      const response = await fetch("/api/dashboard/overview", {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        setData(null);
        setError(
          getApiErrorMessage(payload, "Erro ao carregar dados do painel.")
        );
        return;
      }

      const overview = normalizeOverview(payload);

      if (!overview) {
        setData(null);
        setError("Resposta invalida do dashboard.");
        return;
      }

      setData(overview);
    } catch {
      setData(null);
      setError("Erro ao carregar dados do painel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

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
      <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.16),transparent_35%)]"
        />
        <div className="relative mx-auto max-w-6xl rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 text-center shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-200">
            Dashboard
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-white">
            Carregando leitura operacional
          </h1>
          <p className="mt-3 text-sm text-slate-300">
            Buscando sinais mais recentes para montar a proxima decisao.
          </p>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(244,63,94,0.12),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.16),transparent_40%)]"
        />
        <div className="relative mx-auto max-w-3xl rounded-3xl border border-rose-400/30 bg-slate-950/80 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-rose-200">
            Dashboard indisponivel
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-white">
            A tela abriu, mas os dados nao chegaram
          </h1>
          <p className="mt-3 text-sm text-rose-200">
            {error || "Erro ao carregar dados do painel."}
          </p>
          {serverWarning ? (
            <p className="mt-3 text-sm text-amber-200">{serverWarning}</p>
          ) : null}
          <div className="mt-6">
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </main>
    );
  }

  const isEmpty = data.ads.length === 0;

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.10),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.18),transparent_38%)]"
      />
      <div className="relative mx-auto max-w-7xl">
        <header className="mb-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-200">
                Operacao de decisao
              </p>
              <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
                Dashboard de estabilizacao
              </h1>
              <p className="mt-3 max-w-3xl text-sm text-slate-300">
                Leia o que proteger agora, o que escalar com seguranca e onde o
                caixa esta vazando.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                Ads monitorados
              </p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {data.summary.total_ads}
              </p>
            </div>
          </div>
        </header>

        {serverWarning ? (
          <div className="mb-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            {serverWarning}
          </div>
        ) : null}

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

        {isEmpty ? (
          <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Empty state
            </p>
            <h2 className="mt-3 text-3xl font-semibold text-white">
              Ainda nao ha anuncios suficientes para decidir
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-300">
              O dashboard ficou estavel, mas ainda nao recebeu massa critica de
              dados em ads ou vendas para montar a fila operacional.
            </p>
          </section>
        ) : (
          <>
            <DecisionBanner
              primary={data.headline.primary}
              secondary={data.headline.secondary}
              estimatedImpact={data.headline.estimated_impact}
            />

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)]">
              <div className="space-y-6">
                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                        Radar de zonas
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-white">
                        Onde agir primeiro
                      </h2>
                    </div>
                    <p className="text-sm text-slate-400">
                      Toque em uma zona para filtrar a tabela.
                    </p>
                  </div>
                  <DecisionRadar
                    zones={data.zones}
                    selected={selectedZone}
                    onSelect={setSelectedZone}
                  />
                </section>

                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      KPIs base
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      Pulso financeiro da janela atual
                    </h2>
                  </div>
                  <KpiStrip
                    totalSpend={data.summary.total_spend}
                    totalRevenue={data.summary.total_revenue}
                    totalProfit={data.summary.total_profit}
                    avgRoas={data.summary.avg_roas}
                    totalAds={data.summary.total_ads}
                  />
                </section>

                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                        Mapa operacional
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-white">
                        Anuncios ordenados para a acao
                      </h2>
                    </div>
                    {selectedZone ? (
                      <p className="text-sm text-slate-400">
                        Filtro ativo: {selectedZone}
                      </p>
                    ) : null}
                  </div>
                  <DecisionTable
                    ads={data.ads}
                    insights={data.insights}
                    filterZone={selectedZone}
                  />
                </section>
              </div>

              <aside className="space-y-6">
                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      Fila de leitura
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      Insights mais acionaveis
                    </h2>
                  </div>
                  <InsightFeed insights={data.insights} />
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
