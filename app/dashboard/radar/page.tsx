"use client";

import { useCallback, useEffect, useState } from "react";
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

export default function DashboardRadarPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [radar, setRadar] = useState<RadarItem[]>([]);
  const [projection, setProjection] = useState<ProjectionItem[]>([]);
  const [insights, setInsights] = useState<InsightItem[]>([]);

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

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ProductNav />

        <section className="mt-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)] sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">
                Radar de lucro
              </p>
              <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
                Veja o que proteger, ajustar ou acelerar
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
                O Origem Ads transforma sinais reais em direção prática para
                suas campanhas.
              </p>
            </div>

            <button
              onClick={loadRadar}
              className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10"
            >
              Atualizar radar
            </button>
          </div>

          {loading ? (
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-300">
              Carregando radar...
            </div>
          ) : error ? (
            <div className="mt-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6">
              <p className="text-sm font-medium text-rose-200">{error}</p>
              <button
                onClick={loadRadar}
                className="mt-4 inline-flex items-center justify-center rounded-xl border border-rose-300/20 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-100 transition hover:bg-rose-500/20"
              >
                Tentar novamente
              </button>
            </div>
          ) : !hasData ? (
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <p className="text-lg font-medium text-white">
                Ainda não há dados suficientes para o radar.
              </p>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Assim que seus links e campanhas começarem a alimentar o sistema,
                esta tela vai mostrar com mais clareza onde parar, observar ou
                aumentar investimento.
              </p>
            </div>
          ) : (
            <div className="mt-8 space-y-6">
              {hasProjection ? <OpportunityBanner projection={projection} /> : null}
              {hasRadar ? <ProfitRadar items={radar} /> : null}
              {hasRadar ? <DecisionTable items={radar} /> : null}
              {hasInsights ? <InsightFeed items={insights} /> : null}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}