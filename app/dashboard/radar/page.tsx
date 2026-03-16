"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { RadarApiResponse } from "@/components/radar/types";
import DashboardPlanStrip from "@/components/dashboard/DashboardPlanStrip";
import ProductShell from "@/components/shells/ProductShell";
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

function toDecisionLabel(value: string): string {
  const normalized = value.trim().toUpperCase();
  const labels = integrationsCopy.radar.decisionLabels;

  if (normalized.includes("PAUSE") || normalized.includes("STOP")) {
    return labels.stop;
  }

  if (normalized.includes("SCALE") || normalized.includes("BOOST")) {
    return labels.scale;
  }

  if (normalized.includes("ADJUST") || normalized.includes("FIX")) {
    return labels.adjust;
  }

  return labels.observe;
}

function decisionTone(label: string): string {
  if (label === integrationsCopy.radar.decisionLabels.stop) {
    return "border-[rgba(194,65,12,0.18)] bg-[var(--oa-danger-soft)] text-[#9a3412]";
  }

  if (label === integrationsCopy.radar.decisionLabels.scale) {
    return "border-[rgba(19,121,91,0.18)] bg-[var(--oa-success-soft)] text-[#166534]";
  }

  if (label === integrationsCopy.radar.decisionLabels.adjust) {
    return "border-[rgba(217,119,6,0.18)] bg-[rgba(245,158,11,0.10)] text-[#92400e]";
  }

  return "border-[var(--oa-border-strong)] bg-[var(--oa-surface-muted)] text-[var(--oa-ink)]";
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
      setErrorMessage(integrationsCopy.radar.errors.sessionRequired);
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
        setErrorMessage(integrationsCopy.radar.errors.tenantMissing);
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
        setErrorMessage(getApiErrorMessage(radarPayload, integrationsCopy.radar.errors.loadFailed));
        return;
      }

      setRadarData((radarPayload ?? null) as RadarApiResponse | null);
    } catch {
      setTenantId(null);
      setRadarData(null);
      setErrorMessage(integrationsCopy.radar.errors.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadRadar();
  }, [loadRadar]);

  if (loading) {
    return (
      <ProductShell>
          <div className="oa-panel p-6 text-center text-[var(--oa-ink)]">
            {integrationsCopy.radar.loading}
          </div>
      </ProductShell>
    );
  }

  if (!isAuthenticated) {
    return (
      <ProductShell>
          <div className="oa-panel mx-auto max-w-2xl p-6">
            <h1 className="text-2xl font-bold text-[var(--oa-ink-strong)]">{integrationsCopy.radar.unauth.title}</h1>
            <p className="mt-3 text-[var(--oa-muted)]">{integrationsCopy.radar.unauth.subtitle}</p>
            <div className="mt-5">
              <Link href="/login?next=/dashboard/radar" className="oa-button-primary px-4 py-2 text-sm">
                {integrationsCopy.radar.unauth.loginLabel}
              </Link>
            </div>
          </div>
      </ProductShell>
    );
  }

  if (errorMessage) {
    return (
      <ProductShell>
          <div className="oa-panel mx-auto max-w-2xl border-[rgba(194,65,12,0.18)] p-6">
            <h1 className="text-2xl font-bold text-[var(--oa-ink-strong)]">{integrationsCopy.radar.error.title}</h1>
            <p className="mt-3 text-[#9a3412]">{errorMessage}</p>
            <div className="mt-5 flex gap-3">
              <Link href="/login?next=/dashboard/radar" className="oa-button-primary px-4 py-2 text-sm">
                {integrationsCopy.radar.unauth.loginLabel}
              </Link>
              <button
                onClick={loadRadar}
                className="oa-button-secondary px-4 py-2 text-sm"
              >
                {integrationsCopy.radar.error.retryLabel}
              </button>
            </div>
          </div>
      </ProductShell>
    );
  }

  const metrics = {
    wasted_total: toNumber(radarData?.metrics?.wasted_total),
    avg_confidence: toNumber(radarData?.metrics?.avg_confidence),
    predicted_revenue: toNumber(radarData?.metrics?.predicted_revenue),
  };

  const insights = (radarData?.insights ?? []).map((insight, index) => {
    const insightTypeRaw =
      typeof insight.insight_type === "string" && insight.insight_type.length > 0
        ? insight.insight_type
        : typeof insight.insighttype === "string" && insight.insighttype.length > 0
          ? insight.insighttype
          : "observe";

    const label = toDecisionLabel(insightTypeRaw);

    return {
      id: `${insightTypeRaw}-${index}`,
      label,
      severity: typeof insight.severity === "string" ? insight.severity : "low",
      message:
        typeof insight.message === "string" && insight.message.length > 0
          ? insight.message
          : typeof insight.recommendation === "string" && insight.recommendation.length > 0
            ? insight.recommendation
            : integrationsCopy.radar.insights.autoFallbackMessage,
      gapValue: toNumber(insight.gap_value),
      confidenceScore: toNumber(insight.confidence_score),
      predictedRevenue7d: toNumber(insight.predicted_revenue_7d),
    };
  });

  return (
    <ProductShell>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="oa-panel p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="oa-eyebrow">{integrationsCopy.radar.header.eyebrow}</p>
              <h1 className="mt-2 text-3xl font-bold text-[var(--oa-ink-strong)]">
                {integrationsCopy.radar.header.title}
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">
                {integrationsCopy.radar.header.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/dashboard" className="oa-button-secondary px-3 py-2 text-sm">
                {integrationsCopy.radar.header.backLabel}
              </Link>
              <button
                onClick={loadRadar}
                className="oa-button-secondary px-3 py-2 text-sm"
              >
                {integrationsCopy.radar.header.refreshLabel}
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <section className="oa-panel-soft p-5">
              <p className="text-xs uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                {integrationsCopy.radar.metrics.wastedLabel}
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--oa-ink-strong)]">
                R$ {formatMoney(metrics.wasted_total)}
              </p>
            </section>
            <section className="oa-panel-soft p-5">
              <p className="text-xs uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                {integrationsCopy.radar.metrics.confidenceLabel}
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--oa-ink-strong)]">
                {(metrics.avg_confidence * 100).toFixed(0)}%
              </p>
            </section>
            <section className="oa-panel-soft p-5">
              <p className="text-xs uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                {integrationsCopy.radar.metrics.projectedRevenueLabel}
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--oa-ink-strong)]">
                R$ {formatMoney(metrics.predicted_revenue)}
              </p>
            </section>
          </div>

          <section className="mt-6 rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[var(--oa-muted-soft)]">
                  {integrationsCopy.radar.insights.title}
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-[var(--oa-ink-strong)]">
                  {integrationsCopy.radar.readingCount(insights.length)}
                </h2>
              </div>
              {tenantId ? (
                <p className="text-xs text-[var(--oa-muted-soft)]">
                  {integrationsCopy.radar.insights.tenantReadyLabel}
                </p>
              ) : null}
            </div>

            {insights.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[var(--oa-border-strong)] bg-white p-8 text-center">
                <p className="text-lg text-[var(--oa-ink-strong)]">
                  {integrationsCopy.radar.insights.emptyTitle}
                </p>
                <p className="mt-2 text-sm text-[var(--oa-muted)]">
                  {integrationsCopy.radar.insights.emptySubtitle}
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 lg:grid-cols-2">
                {insights.map((insight) => (
                  <article
                    key={insight.id}
                    className="rounded-2xl border border-[var(--oa-border)] bg-white p-5 shadow-[var(--oa-shadow-sm)]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${decisionTone(insight.label)}`}>
                        {insight.label}
                      </span>
                      {insight.confidenceScore > 0 ? (
                        <span className="rounded-full border border-[var(--oa-border)] bg-white px-3 py-1 text-xs text-[var(--oa-muted)]">
                          {integrationsCopy.radar.insights.confidencePrefix}: {(insight.confidenceScore * 100).toFixed(0)}%
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-4 text-base text-[var(--oa-ink)]">{insight.message}</p>
                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-[var(--oa-muted)]">
                      {insight.gapValue > 0 ? (
                        <span>
                          {integrationsCopy.radar.insights.impactPrefix}: R$ {formatMoney(insight.gapValue)}
                        </span>
                      ) : null}
                      {insight.predictedRevenue7d > 0 ? (
                        <span>
                          {integrationsCopy.radar.insights.potentialPrefix}: R$ {formatMoney(insight.predictedRevenue7d)}
                        </span>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}

            <p className="mt-6 text-sm text-[var(--oa-muted)]">
              {integrationsCopy.radar.insights.footerHint}
            </p>
          </section>
        </section>

        <DashboardPlanStrip compact />
      </div>
    </ProductShell>
  );
}
