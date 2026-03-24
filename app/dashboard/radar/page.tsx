"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";
import OpportunityBanner from "@/components/radar/OpportunityBanner";
import ProfitRadar from "@/components/radar/ProfitRadar";
import DecisionTable from "@/components/radar/DecisionTable";
import InsightFeed from "@/components/radar/InsightFeed";
import type {
  InsightItem,
  ProjectionItem,
  RadarItem,
} from "@/components/radar/types";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type RadarApiPayload = {
  radar?: unknown;
  projection?: unknown;
  insights?: unknown;
  error?: string;
};

function toArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") return [value as T];
  return [];
}

function getApiError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "error" in payload) {
    const candidate = (payload as { error?: unknown }).error;
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate;
    }
  }

  return fallback;
}

function formatRelativeNow(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function DashboardRadarPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [radar, setRadar] = useState<RadarItem[]>([]);
  const [projection, setProjection] = useState<ProjectionItem[]>([]);
  const [insights, setInsights] = useState<InsightItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setRadar([]);
        setProjection([]);
        setInsights([]);
        setError("Sessão expirada. Faça login novamente para abrir o radar.");
        return;
      }

      const response = await fetch("/api/radar", {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload =
        (await response.json().catch(() => null)) as RadarApiPayload | null;

      if (!response.ok) {
        setRadar([]);
        setProjection([]);
        setInsights([]);
        setError(
          getApiError(
            payload,
            "Não foi possível carregar os dados do radar agora."
          )
        );
        return;
      }

      setRadar(toArray<RadarItem>(payload?.radar));
      setProjection(toArray<ProjectionItem>(payload?.projection));
      setInsights(toArray<InsightItem>(payload?.insights));
      setLastUpdated(formatRelativeNow());
    } catch {
      setRadar([]);
      setProjection([]);
      setInsights([]);
      setError("Erro de conexão ao carregar o radar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRadar();
  }, [loadRadar]);

  const hasRadar = radar.length > 0;
  const hasInsights = insights.length > 0;
  const hasProjection = projection.length > 0;
  const hasData = hasRadar || hasInsights || hasProjection;

  const heading = useMemo(() => {
    if (!hasData) {
      return "Ainda não há sinais suficientes.";
    }

    return "Veja o que pausar, ajustar ou escalar.";
  }, [hasData]);

  return (
    <main className="min-h-screen bg-[#08101c] px-4 py-5 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[#111f35] shadow-[0_48px_120px_rgba(0,0,0,0.42),0_0_0_1px_rgba(255,255,255,0.03)]">
          <div className="border-b border-white/10 bg-[#162844] px-5 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              </div>
              <span className="rounded-md border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-300">
                app.origemads.com.br / radar
              </span>
            </div>
          </div>

          <div className="grid min-h-[calc(100vh-180px)] lg:grid-cols-[210px_minmax(0,1fr)]">
            <aside className="hidden border-r border-white/10 bg-black/20 lg:block">
              <div className="px-5 pb-3 pt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Dashboard
              </div>
              <div className="space-y-1 px-3 pb-5">
                {[
                  ["Visão geral", false],
                  ["Radar", true],
                  ["Tracking", false],
                  ["Campanhas", false],
                  ["Insights", false],
                ].map(([label, active]) => (
                  <div
                    key={String(label)}
                    className={`flex items-center gap-3 rounded-r-xl border-l-2 px-4 py-2.5 text-sm ${
                      active
                        ? "border-[#05d4f0] bg-[#05d4f0]/[0.08] text-[#9eefff]"
                        : "border-transparent text-slate-400"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        active ? "bg-[#05d4f0]" : "bg-slate-600"
                      }`}
                    />
                    {label}
                  </div>
                ))}
              </div>
            </aside>

            <div className="p-5 sm:p-6 lg:p-7">
              <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#05d4f0]">
                    Radar de lucro
                  </p>
                  <h1 className="mt-3 text-3xl font-semibold text-white sm:text-[2.35rem] sm:leading-[1.05]">
                    {heading}
                  </h1>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300 sm:text-[15px]">
                    Sinais reais. Ação clara. Lucro no centro.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {lastUpdated ? (
                    <span className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
                      Atualizado às {lastUpdated}
                    </span>
                  ) : null}
                  <button
                    onClick={loadRadar}
                    className="rounded-[10px] bg-[#05d4f0] px-4 py-2.5 text-sm font-semibold text-[#08101c] transition hover:-translate-y-0.5 hover:bg-[#24e8ff] hover:shadow-[0_12px_40px_rgba(5,212,240,0.25)]"
                  >
                    Atualizar radar
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-300">
                  Carregando radar...
                </div>
              ) : error ? (
                <div className="mt-6 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-6">
                  <p className="text-sm font-medium text-rose-100">{error}</p>
                  <button
                    onClick={loadRadar}
                    className="mt-4 rounded-[10px] border border-rose-300/20 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/20"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : !hasData ? (
                <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <p className="text-xl font-semibold text-white">
                    Ainda não há dados suficientes.
                  </p>
                  <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-300">
                    Assim que seus links e campanhas começarem a alimentar o sistema,
                    o radar passa a mostrar o que proteger, ajustar ou acelerar.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  <OpportunityBanner
                    radar={radar}
                    projection={projection}
                    insights={insights}
                  />
                  <ProfitRadar radar={radar} projection={projection} />
                  <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <DecisionTable radar={radar} projection={projection} />
                    <InsightFeed insights={insights} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
