"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";
import OpportunityBanner from "@/components/radar/OpportunityBanner";
import ProfitRadar from "@/components/radar/ProfitRadar";
import DecisionTable from "@/components/radar/DecisionTable";
import InsightFeed from "@/components/radar/InsightFeed";
import type { InsightItem, ProjectionItem, RadarItem } from "@/components/radar/types";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type RadarApiPayload = {
  radar?: unknown;
  projection?: unknown;
  insights?: unknown;
  error?: string;
};

function toArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }

  if (value && typeof value === "object") {
    return [value as T];
  }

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
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [radar, setRadar] = useState<RadarItem[]>([]);
  const [projection, setProjection] = useState<ProjectionItem[]>([]);
  const [insights, setInsights] = useState<InsightItem[]>([]);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        setRadar([]);
        setProjection([]);
        setInsights([]);
        setError("Sessao expirada. Faca login novamente para abrir o radar.");
        return;
      }

      const response = await fetch("/api/radar", {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = (await response.json().catch(() => null)) as RadarApiPayload | null;

      if (!response.ok) {
        setRadar([]);
        setProjection([]);
        setInsights([]);
        setError(getApiError(payload, "Falha ao carregar o radar."));
        return;
      }

      setRadar(toArray<RadarItem>(payload?.radar));
      setProjection(toArray<ProjectionItem>(payload?.projection));
      setInsights(toArray<InsightItem>(payload?.insights));
    } catch {
      setRadar([]);
      setProjection([]);
      setInsights([]);
      setError("Nao foi possivel carregar o radar agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar]);

  const isEmpty = radar.length === 0 && projection.length === 0 && insights.length === 0;

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-6xl">
          <ProductNav />
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <h1 className="text-2xl font-semibold text-white">Radar de decisao</h1>
            <p className="mt-3 text-sm text-slate-300">
              Carregando os sinais mais recentes do seu radar.
            </p>
          </section>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-6xl">
          <ProductNav />
          <section className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-6">
            <h1 className="text-2xl font-semibold text-white">Radar indisponivel no momento</h1>
            <p className="mt-3 text-sm text-rose-100">{error}</p>
            <button
              type="button"
              onClick={() => {
                void loadRadar();
              }}
              className="mt-5 rounded-lg border border-rose-200/50 px-4 py-2 text-sm font-medium text-rose-100 hover:bg-rose-500/20"
            >
              Tentar novamente
            </button>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <div className="mx-auto max-w-6xl space-y-6">
        <ProductNav />

        {isEmpty ? (
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <h1 className="text-2xl font-semibold text-white">Seu radar ainda esta vazio</h1>
            <p className="mt-3 text-sm text-slate-300">
              Assim que os primeiros cliques e vendas entrarem, voce vai ver aqui o que pausar, ajustar ou escalar.
            </p>
          </section>
        ) : null}

        <OpportunityBanner radar={radar} projection={projection} insights={insights} />
        <ProfitRadar radar={radar} />
        <DecisionTable radar={radar} projection={projection} />
        <InsightFeed insights={insights} />
      </div>
    </main>
  );
}
