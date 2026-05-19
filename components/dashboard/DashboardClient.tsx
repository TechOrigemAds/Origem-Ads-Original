"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { dismissDashboardHandoffAction } from "@/app/dashboard/actions";
import { ActivationCard } from "@/components/dashboard/ActivationCard";
import DecisionBanner from "@/components/dashboard/DecisionBanner";
import DecisionRadar from "@/components/dashboard/DecisionRadar";
import DecisionTable from "@/components/dashboard/DecisionTable";
import InsightFeed from "@/components/dashboard/InsightFeed";
import KpiStrip from "@/components/dashboard/KpiStrip";
import ProductNav from "@/components/layout/ProductNav";
import { OnboardingHandoffBanner } from "@/components/dashboard/OnboardingHandoffBanner";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { ActivationContext } from "@/lib/dashboard/activation-context";
import type { DashboardHandoffContext } from "@/lib/dashboard/handoff-context";
import { normalizeDashboardOverview } from "@/lib/dashboard/overview";
import { buildDashboardViewModel } from "@/lib/dashboard/view-model";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type DashboardClientProps = {
  handoff: DashboardHandoffContext;
  activation: ActivationContext;
  totalTrackingLinksCount?: number | null;
  activeTrackingLinksCount?: number | null;
  serverWarning?: string | null;
};

type DashboardTab = "agora" | "origens" | "leituras";

const dashboardTabs: Array<{ key: DashboardTab; label: string }> = [
  { key: "agora", label: "Agora" },
  { key: "origens", label: "Origens" },
  { key: "leituras", label: "Leituras" },
];

const pageShellClass =
  "landing-theme landing-selection relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-8";

const ambientGlowStyle = {
  background:
    "radial-gradient(circle at top, var(--oa-amber-soft) 0%, transparent 30%), radial-gradient(circle at bottom right, color-mix(in srgb, var(--oa-outline-variant) 20%, transparent 80%) 0%, transparent 38%)",
} as const;

const heroCardStyle = {
  background:
    "radial-gradient(circle at top, var(--oa-amber-soft) 0%, transparent 24%), linear-gradient(180deg, var(--oa-card) 0%, var(--oa-bg) 100%)",
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 75%, transparent 25%)",
  boxShadow: "0 26px 80px rgba(0, 0, 0, 0.34)",
} as const;

const panelCardStyle = {
  background: "linear-gradient(180deg, var(--oa-card) 0%, var(--oa-bg) 100%)",
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 75%, transparent 25%)",
  boxShadow: "0 26px 80px rgba(0, 0, 0, 0.34)",
} as const;

const infoChipStyle = {
  background: "color-mix(in srgb, var(--oa-surface) 82%, black 18%)",
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 70%, transparent 30%)",
} as const;

const primaryButtonStyle = {
  background: "var(--oa-primary)",
  color: "var(--oa-on-primary)",
  boxShadow: "var(--oa-shadow-cta)",
} as const;

const quietButtonStyle = {
  borderColor: "var(--oa-card-border)",
  color: "var(--oa-text-primary)",
} as const;

const errorCardStyle = {
  background: "linear-gradient(180deg, var(--oa-card) 0%, var(--oa-bg) 100%)",
  borderColor: "color-mix(in srgb, var(--oa-red) 24%, transparent 76%)",
  boxShadow: "0 26px 80px rgba(0, 0, 0, 0.34)",
} as const;

const errorAmbientStyle = {
  background:
    "radial-gradient(circle at top, var(--oa-red-soft) 0%, transparent 32%), radial-gradient(circle at bottom right, var(--oa-amber-soft) 0%, transparent 40%)",
} as const;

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

type RawOverviewAd = {
  ad_id?: unknown;
  tracking_link_id?: unknown;
  origin_name?: unknown;
  origin_short_id?: unknown;
};

function readOptionalString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function enrichOverviewAdsWithOriginFields(params: {
  normalizedOverview: NonNullable<ReturnType<typeof normalizeDashboardOverview>>;
  payload: unknown;
}) {
  const { normalizedOverview, payload } = params;

  if (!payload || typeof payload !== "object") {
    return normalizedOverview;
  }

  const rawAds = Array.isArray((payload as { ads?: unknown }).ads)
    ? ((payload as { ads: unknown[] }).ads as RawOverviewAd[])
    : [];

  if (rawAds.length === 0) {
    return normalizedOverview;
  }

  const rawByAdId = new Map<string, RawOverviewAd>();
  for (const rawAd of rawAds) {
    const adId = readOptionalString(rawAd.ad_id);
    if (adId) {
      rawByAdId.set(adId, rawAd);
    }
  }

  return {
    ...normalizedOverview,
    ads: normalizedOverview.ads.map((ad) => {
      const raw = rawByAdId.get(ad.ad_id);

      return {
        ...ad,
        tracking_link_id: readOptionalString(raw?.tracking_link_id),
        origin_name: readOptionalString(raw?.origin_name),
        origin_short_id: readOptionalString(raw?.origin_short_id),
      };
    }),
  };
}

function SummaryChip({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-[14px] border px-3 py-2.5" style={infoChipStyle}>
      <p
        className="text-[11px] uppercase tracking-[0.16em]"
        style={{ color: "var(--oa-text-muted)" }}
      >
        {label}
      </p>
      <p
        className="mt-1 text-base font-semibold sm:text-lg"
        style={{ color: "var(--oa-text-primary)" }}
      >
        {value}
      </p>
    </div>
  );
}

export default function DashboardClient({
  handoff,
  activation,
  totalTrackingLinksCount = null,
  activeTrackingLinksCount = null,
  serverWarning,
}: DashboardClientProps) {
  const [overview, setOverview] =
    useState<ReturnType<typeof normalizeDashboardOverview>>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>("agora");
  const origensRef = useRef<HTMLElement>(null);

  function handleZoneSelect(zone: string | null) {
    setSelectedZone(zone);
    if (zone !== null) {
      setActiveTab("origens");
      setTimeout(() => {
        origensRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
  }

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
        setOverview(null);
        setError(dashboardCopy.error.sessionRequired);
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
        setOverview(null);
        setError(getApiErrorMessage(payload, dashboardCopy.error.loadFailed));
        return;
      }

      const normalizedOverview = normalizeDashboardOverview(payload);

      if (!normalizedOverview) {
        setOverview(null);
        setError(dashboardCopy.error.invalidResponse);
        return;
      }

      const enrichedOverview = enrichOverviewAdsWithOriginFields({
        normalizedOverview,
        payload,
      });

      setOverview(enrichedOverview);
    } catch {
      setOverview(null);
      setError(dashboardCopy.error.loadFailed);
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
      // keep banner visible if dismiss persistence fails
    }
  }

  if (loading) {
    return (
      <main className={pageShellClass}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={ambientGlowStyle}
        />
        <div className="relative mx-auto max-w-7xl">
          <ProductNav />
          <section
            className="mt-4 rounded-[32px] border p-8 text-center sm:p-10"
            style={heroCardStyle}
          >
            <p
              className="text-xs uppercase tracking-[0.22em]"
              style={{ color: "var(--oa-primary-light)" }}
            >
              {dashboardCopy.loading.eyebrow}
            </p>
            <h1
              className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl"
              style={{ color: "var(--oa-text-primary)" }}
            >
              {dashboardCopy.loading.title}
            </h1>
            <p
              className="mx-auto mt-4 max-w-2xl text-sm leading-7 sm:text-base"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              {dashboardCopy.loading.subtitle}
            </p>
          </section>
        </div>
      </main>
    );
  }

  if (error || !overview) {
    return (
      <main className={pageShellClass}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={errorAmbientStyle}
        />
        <div className="relative mx-auto max-w-7xl">
          <ProductNav />
          <section
            className="mx-auto mt-4 max-w-3xl rounded-[32px] border p-8 sm:p-10"
            style={errorCardStyle}
          >
            <p
              className="text-xs uppercase tracking-[0.22em]"
              style={{
                color:
                  "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
              }}
            >
              {dashboardCopy.error.eyebrow}
            </p>
            <h1
              className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl"
              style={{ color: "var(--oa-text-primary)" }}
            >
              {dashboardCopy.error.title}
            </h1>
            <p
              className="mt-4 text-sm leading-7"
              style={{
                color:
                  "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
              }}
            >
              {error || dashboardCopy.error.fallbackMessage}
            </p>

            {serverWarning ? (
              <p
                className="mt-3 text-sm leading-6"
                style={{ color: "var(--oa-primary-light)" }}
              >
                {serverWarning}
              </p>
            ) : null}

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={primaryButtonStyle}
              >
                {dashboardCopy.error.retryLabel}
              </button>

              <Link
                href="/dashboard/tracking-links/new"
                className="cursor-pointer rounded-xl border px-4 py-2 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={quietButtonStyle}
              >
                Criar link
              </Link>

              <Link
                href="/help"
                className="cursor-pointer rounded-xl border px-4 py-2 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={quietButtonStyle}
              >
                Abrir ajuda
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const viewModel = buildDashboardViewModel({
    overview,
    selectedZone,
    serverWarning,
  });
  const collection = viewModel.collectionState;
  const hasData = !viewModel.emptyState.isEmpty;
  const isCollectionPaused =
    hasData &&
    (totalTrackingLinksCount ?? 0) > 0 &&
    (activeTrackingLinksCount ?? 0) === 0;
  const hasCollectionContextWithoutActiveRead =
    hasData &&
    viewModel.kpis.totalAds === 0 &&
    (collection.collectingRowsCount > 0 ||
      collection.historicalRowsCount > 0 ||
      collection.unknownRowsCount > 0);

  const handoffBannerProps =
    !dismissed &&
    handoff.shouldShowHandoff &&
    handoff.headline &&
    handoff.summary &&
    handoff.nextAction
      ? {
          headline: handoff.headline,
          summary: handoff.summary,
          nextAction: handoff.nextAction,
          confidenceLevel: handoff.confidenceLevel,
        }
      : null;

  return (
    <main className={pageShellClass}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={ambientGlowStyle}
      />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section
          className="relative mt-4 overflow-hidden rounded-[28px] border p-5 sm:p-6 lg:p-7"
          style={heroCardStyle}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              background:
                "linear-gradient(90deg, transparent, color-mix(in srgb, var(--oa-primary) 28%, transparent 72%), transparent)",
            }}
          />

          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1
                className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {hasData
                  ? "Leitura operacional da conta"
                  : dashboardCopy.header.empty.title}
              </h1>
              <p
                className="mt-3 max-w-2xl text-sm leading-6 sm:text-base"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                {hasData
                  ? collection.summaryLabel
                  : dashboardCopy.header.empty.subtitle}
              </p>
            </div>

            <div className="grid w-full max-w-xl gap-3 grid-cols-2 md:grid-cols-3">
              <SummaryChip
                label="Coletando agora"
                value={collection.collectingRowsCount}
              />
              <SummaryChip
                label="Histórico"
                value={collection.historicalRowsCount}
              />
              <SummaryChip
                label="Não classificado"
                value={collection.unknownRowsCount}
              />
            </div>
          </div>

        </section>

        {viewModel.emptyState.isEmpty ? (
          <>
            {handoffBannerProps ? (
              <OnboardingHandoffBanner
                headline={handoffBannerProps.headline}
                summary={handoffBannerProps.summary}
                nextAction={handoffBannerProps.nextAction}
                confidenceLevel={handoffBannerProps.confidenceLevel}
                onDismiss={handleDismissHandoff}
              />
            ) : null}

            <section
              className="mt-6 rounded-[32px] border p-8 sm:p-10"
              style={panelCardStyle}
            >
              <p
                className="text-xs uppercase tracking-[0.22em]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                {dashboardCopy.empty.eyebrow}
              </p>
              <h2
                className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {dashboardCopy.empty.title}
              </h2>
              <p
                className="mt-4 max-w-2xl text-sm leading-7 sm:text-base"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                {dashboardCopy.empty.description}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  style={primaryButtonStyle}
                >
                  {dashboardCopy.empty.primaryCtaLabel}
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="cursor-pointer rounded-xl border px-4 py-2 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  style={quietButtonStyle}
                >
                  {dashboardCopy.empty.secondaryCtaLabel}
                </Link>
              </div>

              <p
                className="mt-4 max-w-2xl text-sm leading-6"
                style={{ color: "var(--oa-text-muted)" }}
              >
                {dashboardCopy.empty.followUpNote}
              </p>
            </section>
          </>
        ) : (
          <>
            {hasCollectionContextWithoutActiveRead ? (
              <p
                className="mt-6 text-sm leading-6"
                style={{ color: "var(--oa-text-muted)" }}
              >
                Sem leitura ativa suficiente agora. O resumo acima mostra o que
                ainda está coletando e o que já é histórico.
              </p>
            ) : null}

            <section className="mt-4 rounded-[22px] border p-2" style={panelCardStyle}>
              <div
                role="tablist"
                aria-label="Seções do dashboard"
                className="mx-auto flex w-fit flex-wrap justify-center gap-2"
              >
                {dashboardTabs.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      id={`dashboard-tab-${tab.key}`}
                      aria-selected={isActive}
                      aria-controls={`dashboard-panel-${tab.key}`}
                      onClick={() => setActiveTab(tab.key)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                          e.preventDefault();
                          const currentIndex = dashboardTabs.findIndex(
                            (t) => t.key === activeTab
                          );
                          const nextIndex =
                            e.key === "ArrowLeft"
                              ? (currentIndex - 1 + dashboardTabs.length) %
                                dashboardTabs.length
                              : (currentIndex + 1) % dashboardTabs.length;
                          setActiveTab(dashboardTabs[nextIndex].key);
                        }
                      }}
                      className="cursor-pointer rounded-lg border px-3 py-3 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      style={
                        isActive
                          ? primaryButtonStyle
                          : {
                              ...quietButtonStyle,
                              background: "transparent",
                            }
                      }
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {activeTab === "agora" ? (
              <section
                id="dashboard-panel-agora"
                role="tabpanel"
                aria-labelledby="dashboard-tab-agora"
                className="mt-4 space-y-4"
              >


                <DecisionRadar
                  radar={viewModel.radar}
                  onSelect={handleZoneSelect}
                  density="compact"
                />

                <div className="flex flex-col gap-3 rounded-2xl border border-[var(--oa-card-border)] bg-[color-mix(in_srgb,var(--oa-surface)_82%,black_18%)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p
                      className="text-sm leading-6"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {collection.attentionLabel}
                    </p>
                    {isCollectionPaused ? (
                      <p
                        className="mt-1 text-sm leading-6"
                        style={{ color: "var(--oa-primary-light)" }}
                      >
                        {dashboardCopy.collectionPaused.description}
                      </p>
                    ) : null}
                    {viewModel.hero.serverWarning ? (
                      <p
                        className="mt-1 text-sm leading-6"
                        style={{ color: "var(--oa-primary-light)" }}
                      >
                        {viewModel.hero.serverWarning}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link
                      href={collection.primaryActionHref}
                      className="cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      style={primaryButtonStyle}
                    >
                      {collection.primaryActionLabel}
                    </Link>
                    <Link
                      href="/dashboard/tracking-links/new"
                      className="cursor-pointer rounded-xl border px-4 py-2.5 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      style={quietButtonStyle}
                    >
                      Criar nova origem
                    </Link>
                  </div>
                </div>
<section className="rounded-[24px] border p-4" style={panelCardStyle}>
                  <div className="mb-4">
                    <p
                      className="text-xs uppercase tracking-[0.14em]"
                      style={{ color: "var(--oa-text-muted)" }}
                    >
                      {dashboardCopy.sections.kpis.eyebrow}
                    </p>
                    <h2
                      className="mt-1 text-lg font-semibold"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {dashboardCopy.sections.kpis.title}
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <KpiStrip kpis={viewModel.kpis} />
                  </div>
                </section>

                <DecisionBanner decisionBanner={viewModel.decisionBanner} />
              </section>
            ) : null}

            {activeTab === "origens" ? (
              <section
                ref={origensRef}
                id="dashboard-panel-origens"
                role="tabpanel"
                aria-labelledby="dashboard-tab-origens"
                className="mt-4 space-y-4"
              >
                <section className="rounded-[24px] border p-4" style={panelCardStyle}>
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2
                        className="text-lg font-semibold"
                        style={{ color: "var(--oa-text-primary)" }}
                      >
                        {viewModel.table.isFiltered && viewModel.table.selectedZone
                          ? (dashboardCopy.sections.table.zoneTitles as Record<string, string>)[viewModel.table.selectedZone]
                            ?? dashboardCopy.sections.table.zoneTitles.all
                          : dashboardCopy.sections.table.zoneTitles.all}
                      </h2>
                      {viewModel.table.isFiltered ? (
                        <p
                          className="mt-1 text-sm"
                          style={{ color: "var(--oa-text-muted)" }}
                        >
                          {dashboardCopy.sections.table.filteredFromRadarLabel}
                        </p>
                      ) : null}
                    </div>

                    {viewModel.table.isFiltered ? (
                      <button
                        type="button"
                        onClick={() => handleZoneSelect(null)}
                        className="cursor-pointer rounded-xl border px-4 py-2 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                        style={quietButtonStyle}
                      >
                        {dashboardCopy.sections.table.clearFilterLabel}
                      </button>
                    ) : null}
                  </div>

                  {viewModel.table.isFiltered && viewModel.table.rows.length === 0 ? (
                    <div
                      className="rounded-2xl border border-dashed px-4 py-8 text-center"
                      style={{
                        borderColor:
                          "color-mix(in srgb, var(--oa-outline-variant) 64%, transparent 36%)",
                        background:
                          "color-mix(in srgb, var(--oa-card) 62%, transparent 38%)",
                      }}
                    >
                      <p
                        className="text-sm font-medium"
                        style={{ color: "var(--oa-text-primary)" }}
                      >
                        {dashboardCopy.sections.table.emptyFiltered.title}
                      </p>
                      <p
                        className="mt-2 text-sm"
                        style={{ color: "var(--oa-text-muted)" }}
                      >
                        {dashboardCopy.sections.table.emptyFiltered.description}
                      </p>
                    </div>
                  ) : (
                    <DecisionTable table={viewModel.table} />
                  )}

                  <div className="mt-4">
                    <Link
                      href="/dashboard/tracking-links/new"
                      className="cursor-pointer rounded-xl border px-4 py-2 text-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      style={quietButtonStyle}
                    >
                      Criar nova origem
                    </Link>
                  </div>
                </section>
              </section>
            ) : null}

            {activeTab === "leituras" ? (
              <section
                id="dashboard-panel-leituras"
                role="tabpanel"
                aria-labelledby="dashboard-tab-leituras"
                className="mt-4 space-y-4"
              >
                <div className="px-1">
                  <h2
                    className="text-lg font-semibold"
                    style={{ color: "var(--oa-text-primary)" }}
                  >
                    {dashboardCopy.sections.insights.title}
                  </h2>
                </div>

                <InsightFeed insights={viewModel.insights.items} />

                {handoffBannerProps ? (
                  <OnboardingHandoffBanner
                    headline={handoffBannerProps.headline}
                    summary={handoffBannerProps.summary}
                    nextAction={handoffBannerProps.nextAction}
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
              </section>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
