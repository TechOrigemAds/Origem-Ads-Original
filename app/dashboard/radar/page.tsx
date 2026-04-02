"use client";

import Link from "next/link";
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
        setError("Sessão expirada. Faça login novamente para abrir sua leitura.");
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
            "Não foi possível carregar sua leitura agora."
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
      setError("Erro de conexão ao carregar sua leitura.");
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
      return "Sua leitura ainda está ganhando contexto.";
    }

    return "Veja o que merece atenção agora.";
  }, [hasData]);

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section className="overflow-hidden rounded-[30px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] shadow-[0_26px_80px_rgba(0,0,0,0.34)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.28),transparent)]" />

          <div className="border-b border-[#514532]/55 bg-[#171717] px-5 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              </div>
              <span className="rounded-md border border-[#514532]/60 bg-[#111111] px-3 py-1 text-[11px] font-medium text-[#D5C4AB]/75">
                app.origemads.com.br / leitura
              </span>
            </div>
          </div>

          <div className="grid min-h-[calc(100vh-180px)] lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="hidden border-r border-[#514532]/55 bg-black/20 lg:block">
              <div className="px-5 pb-3 pt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D5C4AB]/45">
                Acompanhar
              </div>
              <div className="space-y-1 px-3 pb-5">
                {[
                  ["Painel", false],
                  ["Leitura", true],
                  ["Links", false],
                  ["Ajuda", false],
                ].map(([label, active]) => (
                  <div
                    key={String(label)}
                    className={`flex items-center gap-3 rounded-r-xl border-l-2 px-4 py-2.5 text-sm ${
                      active
                        ? "border-[#FFB800] bg-[#FFB800]/10 text-[#F7D77A]"
                        : "border-transparent text-[#D5C4AB]/72"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        active ? "bg-[#FFB800]" : "bg-[#6A5A44]"
                      }`}
                    />
                    {label}
                  </div>
                ))}
              </div>
            </aside>

            <div className="p-5 sm:p-6 lg:p-7">
              <div className="flex flex-col gap-4 border-b border-[#514532]/55 pb-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F7D77A]">
                    Sua leitura
                  </p>
                  <h1 className="mt-3 text-3xl font-semibold text-[#F7F3EE] sm:text-[2.35rem] sm:leading-[1.05]">
                    {heading}
                  </h1>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-[15px]">
                    Veja o que merece atenção, o que revisar e onde seguir com mais segurança.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {lastUpdated ? (
                    <span className="rounded-md border border-[#514532]/60 bg-[#171717] px-3 py-2 text-xs text-[#D5C4AB]/75">
                      Atualizado às {lastUpdated}
                    </span>
                  ) : null}
                  <button
                    onClick={loadRadar}
                    className="rounded-[10px] bg-[#FFB800] px-4 py-2.5 text-sm font-semibold text-[#2A1A00] transition hover:-translate-y-0.5 hover:bg-[#FFD15A] hover:shadow-[0_12px_40px_rgba(255,184,0,0.18)]"
                  >
                    Atualizar leitura
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="mt-6 rounded-2xl border border-[#514532]/70 bg-[#171717] p-6 text-sm text-[#D5C4AB]/80">
                  Montando sua leitura...
                </div>
              ) : error ? (
                <div className="mt-6 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-6">
                  <p className="text-sm font-medium text-rose-100">{error}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      onClick={loadRadar}
                      className="rounded-[10px] border border-rose-300/20 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/20"
                    >
                      Tentar novamente
                    </button>
                    <Link
                      href="/dashboard/tracking-links"
                      className="rounded-[10px] border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                    >
                      Ver meus links
                    </Link>
                  </div>
                </div>
              ) : !hasData ? (
                <div className="mt-6 rounded-2xl border border-[#514532]/70 bg-[#171717] p-6">
                  <p className="text-xl font-semibold text-[#F7F3EE]">
                    Ainda não há sinais suficientes.
                  </p>
                  <p className="mt-2 max-w-2xl text-sm leading-7 text-[#D5C4AB]/80">
                    Assim que seus links e campanhas começarem a alimentar o sistema,
                    esta leitura passa a mostrar o que proteger, revisar ou acelerar.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      href="/dashboard/tracking-links"
                      className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                    >
                      Ver meus links
                    </Link>
                    <Link
                      href="/dashboard/tracking-links/new"
                      className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
                    >
                      Criar novo link
                    </Link>
                  </div>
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

                  <div className="rounded-[24px] border border-[#7B5D1D]/70 bg-[#FFB800]/10 p-5">
                    <p className="text-sm font-semibold text-[#F7D77A]">Próximo passo</p>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-[#F7F3EE]">
                      Use esta leitura como ponto de partida. Se precisar mexer em alguma campanha ou revisar um link, volte aos seus links e compare o que mudou depois.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link href="/paywall" className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]">
                        Desbloquear visão completa
                      </Link>
                      <Link href="/dashboard/tracking-links" className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]">
                        Voltar para meus links
                      </Link>
                    </div>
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
