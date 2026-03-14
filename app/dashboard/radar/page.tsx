"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ProductNav from "@/components/layout/ProductNav";
import type { RadarApiResponse } from "@/components/radar/types";
import { integrationsCopy } from "@/lib/copy/integrationsCopy";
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

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value: number): string {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function formatInsightType(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toUpperCase();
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
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-7xl">
          <ProductNav />
          <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-6 text-center">
            {integrationsCopy.radar.loading}
          </div>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-7xl">
          <ProductNav />
          <div className="mx-auto max-w-2xl rounded-xl border border-slate-700 bg-slate-900/70 p-6">
            <h1 className="text-2xl font-bold">{integrationsCopy.radar.unauth.title}</h1>
            <p className="mt-3 text-slate-300">{integrationsCopy.radar.unauth.subtitle}</p>
            <div className="mt-5">
              <Link href="/login?next=/dashboard/radar" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
                {integrationsCopy.radar.unauth.loginLabel}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (errorMessage) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
        <div className="mx-auto max-w-7xl">
          <ProductNav />
          <div className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-red-500/10 p-6">
            <h1 className="text-2xl font-bold">{integrationsCopy.radar.error.title}</h1>
            <p className="mt-3 text-red-200">{errorMessage}</p>
            <div className="mt-5 flex gap-3">
              <Link href="/login?next=/dashboard/radar" className="rounded-lg bg-white px-4 py-2 font-medium text-slate-900">
                {integrationsCopy.radar.unauth.loginLabel}
              </Link>
              <button
                onClick={loadRadar}
                className="rounded-lg border border-slate-500 px-4 py-2 text-slate-200"
              >
                {integrationsCopy.radar.error.retryLabel}
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const metrics = {
    wasted_total: toNumber(radarData?.metrics?.wasted_total),
    avg_confidence: toNumber(radarData?.metrics?.avg_confidence),
    predicted_revenue: toNumber(radarData?.metrics?.predicted_revenue),
  };

  const insights = (radarData?.insights ?? []).map((insight) => {
    const insightTypeRaw =
      typeof insight.insight_type === "string" && insight.insight_type.length > 0
        ? insight.insight_type
        : typeof insight.insighttype === "string" && insight.insighttype.length > 0
          ? insight.insighttype
          : "observe";

    return {
      insighttype: insightTypeRaw,
      severity: typeof insight.severity === "string" ? insight.severity : "low",
      message:
        typeof insight.message === "string" && insight.message.length > 0
          ? insight.message
          : typeof insight.recommendation === "string" && insight.recommendation.length > 0
            ? insight.recommendation
            : "Insight gerado automaticamente.",
      gap_value: toNumber(insight.gap_value),
      confidence_score: toNumber(insight.confidence_score),
      predicted_revenue_7d: toNumber(insight.predicted_revenue_7d),
    };
  });

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 p-8 text-white">
      <div className="mx-auto max-w-7xl">
        <ProductNav />

        <div className="mb-8 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.1em] text-slate-400">{integrationsCopy.radar.header.eyebrow}</p>
            <h1 className="mt-1 text-3xl font-bold">{integrationsCopy.radar.header.title}</h1>
            {tenantId ? (
              <p className="mt-1 text-xs text-slate-400">
                {integrationsCopy.radar.header.tenantLabel}: {tenantId}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200">
              {integrationsCopy.radar.header.backLabel}
            </Link>
            <button
              onClick={loadRadar}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200"
            >
              {integrationsCopy.radar.header.refreshLabel}
            </button>
          </div>
        </div>

        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl bg-gradient-to-r from-red-500 to-red-600 p-8 text-white shadow-xl">
              <h2 className="text-4xl font-black">R$ {formatMoney(metrics.wasted_total)}</h2>
              <p className="text-lg opacity-90">{integrationsCopy.radar.metrics.wastedLabel}</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-r from-blue-500 to-blue-600 p-8 text-white shadow-xl">
              <h2 className="text-4xl font-black">{(metrics.avg_confidence * 100).toFixed(0)}%</h2>
              <p className="text-lg opacity-90">{integrationsCopy.radar.metrics.confidenceLabel}</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-r from-green-500 to-green-600 p-8 text-white shadow-xl">
              <h2 className="text-4xl font-black">R$ {formatMoney(metrics.predicted_revenue)}</h2>
              <p className="text-lg opacity-90">{integrationsCopy.radar.metrics.projectedRevenueLabel}</p>
            </div>
          </div>

          <section>
            <h3 className="mb-6 flex items-center text-3xl font-bold">
              {integrationsCopy.radar.insights.title}
              <span className="ml-4 rounded-full bg-gray-200 px-3 py-1 text-sm text-slate-900">
                {insights.length}
              </span>
            </h3>

            <div className="grid gap-4">
              {insights.map((insight, index) => (
                <div
                  key={`${insight.insighttype}-${index}`}
                  className={`rounded-2xl border-l-8 p-6 shadow-md transition-all hover:shadow-lg ${
                    insight.severity === "high"
                      ? "border-red-500 bg-red-50 text-slate-900"
                      : insight.severity === "medium"
                        ? "border-yellow-500 bg-yellow-50 text-slate-900"
                        : "border-green-500 bg-green-50 text-slate-900"
                  }`}
                >
                  <div className="mb-2 text-xl font-bold">{insight.message}</div>
                  <div className="grid grid-cols-2 gap-4 text-sm opacity-80 md:grid-cols-4">
                    <span>{integrationsCopy.radar.insights.gapPrefix}: R$ {formatMoney(insight.gap_value)}</span>
                    <span>{integrationsCopy.radar.insights.confidencePrefix}: {(insight.confidence_score * 100).toFixed(0)}%</span>
                    <span>{integrationsCopy.radar.insights.projectionPrefix}: R$ {formatMoney(insight.predicted_revenue_7d)}</span>
                    <span>{formatInsightType(insight.insighttype)}</span>
                  </div>
                </div>
              ))}

              {insights.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-gray-300 p-12 text-center text-slate-300">
                  <p className="text-xl">{integrationsCopy.radar.insights.emptyTitle}</p>
                  <p className="mt-2 text-sm opacity-70">{integrationsCopy.radar.insights.emptySubtitle}</p>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
