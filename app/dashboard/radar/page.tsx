"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import OpportunityBanner from "@/components/radar/OpportunityBanner";
import ProfitRadar from "@/components/radar/ProfitRadar";
import DecisionTable from "@/components/radar/DecisionTable";
import InsightFeed from "@/components/radar/InsightFeed";
import type { RadarApiResponse } from "@/components/radar/types";
import { getSupabaseBrowserClient } from "@/lib/supabase";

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

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");

  if (parts.length < 2) {
    return null;
  }

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const normalized = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const decoded = atob(normalized);
    const json = JSON.parse(decoded) as Record<string, unknown>;
    return json;
  } catch {
    return null;
  }
}

function extractTenantIdFromToken(accessToken: string): string | null {
  const payload = decodeJwtPayload(accessToken);

  if (!payload) {
    return null;
  }

  const rootTenant = typeof payload.tenant_id === "string" ? payload.tenant_id : null;

  if (rootTenant && isValidUuid(rootTenant)) {
    return rootTenant;
  }

  const appMetadata =
    payload.app_metadata && typeof payload.app_metadata === "object"
      ? (payload.app_metadata as Record<string, unknown>)
      : null;

  const appTenant = appMetadata && typeof appMetadata.tenant_id === "string"
    ? appMetadata.tenant_id
    : null;

  if (appTenant && isValidUuid(appTenant)) {
    return appTenant;
  }

  const userMetadata =
    payload.user_metadata && typeof payload.user_metadata === "object"
      ? (payload.user_metadata as Record<string, unknown>)
      : null;

  const userTenant = userMetadata && typeof userMetadata.tenant_id === "string"
    ? userMetadata.tenant_id
    : null;

  if (userTenant && isValidUuid(userTenant)) {
    return userTenant;
  }

  return null;
}

function getTenantFromUrl(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  const tenantId = new URLSearchParams(window.location.search).get("tenant_id")?.trim() ?? "";
  return tenantId && isValidUuid(tenantId) ? tenantId : null;
}

export default function DashboardRadarPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [radarData, setRadarData] = useState<RadarApiResponse | null>(null);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      setIsAuthenticated(false);
      setTenantId(null);
      setRadarData(null);
      setErrorMessage("Faca login para acessar o radar.");
      setLoading(false);
      return;
    }

    setIsAuthenticated(true);

    try {
      let resolvedTenantId = getTenantFromUrl();

      if (!resolvedTenantId && typeof window !== "undefined") {
        const fromStorage = window.localStorage.getItem("origem_active_tenant_id")?.trim() ?? "";

        if (fromStorage && isValidUuid(fromStorage)) {
          resolvedTenantId = fromStorage;
        }
      }

      if (!resolvedTenantId) {
        resolvedTenantId = extractTenantIdFromToken(session.access_token);
      }

      if (!resolvedTenantId) {
        const { data: rpcTenantId } = await supabase.rpc("get_user_tenant");
        const candidate = typeof rpcTenantId === "string" ? rpcTenantId.trim() : "";

        if (candidate && isValidUuid(candidate)) {
          resolvedTenantId = candidate;
        }
      }

      if (!resolvedTenantId) {
        setTenantId(null);
        setRadarData(null);
        setErrorMessage("Nao foi possivel resolver tenant_id da sessao.");
        return;
      }

      setTenantId(resolvedTenantId);

      if (typeof window !== "undefined") {
        window.localStorage.setItem("origem_active_tenant_id", resolvedTenantId);
      }

      const headers: HeadersInit = {
        Authorization: `Bearer ${session.access_token}`,
        "x-tenant-id": resolvedTenantId,
      };

      const radarRes = await fetch(`/api/radar?tenant_id=${encodeURIComponent(resolvedTenantId)}`, {
        method: "GET",
        cache: "no-store",
        headers,
      });

      const radarPayload = (await radarRes.json().catch(() => null)) as RadarApiResponse | null;

      if (!radarRes.ok) {
        setRadarData(null);
        setErrorMessage(getApiErrorMessage(radarPayload, "Falha ao carregar /api/radar."));
        return;
      }

      setRadarData((radarPayload ?? null) as RadarApiResponse | null);
    } catch {
      setTenantId(null);
      setRadarData(null);
      setErrorMessage("Erro de conexao ao carregar o radar.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadRadar();
  }, [loadRadar]);

  if (loading) {
    return <div className="p-10 text-white">Carregando radar oficial...</div>;
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-700 bg-slate-900/70 p-6">
          <h1 className="text-2xl font-bold">Login necessario</h1>
          <p className="mt-3 text-slate-300">Entre na conta para abrir o /dashboard/radar.</p>
          <div className="mt-5">
            <Link href="/login" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
              Ir para login
            </Link>
          </div>
        </div>
      </main>
    );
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

  const radar = radarData?.radar ?? [];
  const projection = radarData?.projection ?? [];
  const insights = radarData?.insights ?? [];
  const hasData = radar.length > 0 || projection.length > 0 || insights.length > 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-slate-400">Radar oficial</p>
            <h1 className="mt-1 text-3xl font-bold">Dashboard Radar</h1>
            {tenantId ? <p className="mt-1 text-xs text-slate-400">tenant_id: {tenantId}</p> : null}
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

        {!hasData ? (
          <section className="rounded-xl bg-slate-800/60 p-6 backdrop-blur">
            <h2 className="text-lg font-semibold text-white">Radar vazio</h2>
            <p className="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">
              Nenhum dado retornado por /api/radar para este tenant.
            </p>
          </section>
        ) : (
          <div className="space-y-6">
            <OpportunityBanner radar={radar} projection={projection} insights={insights} />
            <ProfitRadar radar={radar} />
            <DecisionTable radar={radar} projection={projection} />
            <InsightFeed insights={insights} />
          </div>
        )}
      </div>
    </main>
  );
}
