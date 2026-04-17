"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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

const warningBannerStyle = {
  background: "var(--oa-amber-soft)",
  borderColor: "color-mix(in srgb, var(--oa-primary) 30%, transparent 70%)",
} as const;

const pausedBannerStyle = {
  background: "var(--oa-amber-soft)",
  borderColor: "color-mix(in srgb, var(--oa-primary) 30%, transparent 70%)",
} as const;

const nextStepStyle = {
  background: "var(--oa-amber-soft)",
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 92%, var(--oa-primary) 8%)",
} as const;

const primaryButtonStyle = {
  background: "var(--oa-primary)",
  color: "var(--oa-on-primary)",
  boxShadow: "var(--oa-shadow-cta)",
} as const;

const secondaryButtonStyle = {
  borderColor: "var(--oa-card-border)",
  background: "color-mix(in srgb, var(--oa-amber-soft) 100%, transparent)",
  color: "var(--oa-text-primary)",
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

function SummaryChip({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-2xl border px-4 py-3" style={infoChipStyle}>
      <p
        className="text-[11px] uppercase tracking-[0.16em]"
        style={{ color: "var(--oa-text-muted)" }}
      >
        {label}
      </p>
      <p
        className="mt-2 text-lg font-semibold"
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

      setOverview(normalizedOverview);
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
                className="rounded-xl px-4 py-2 text-sm font-semibold transition-all"
                style={primaryButtonStyle}
              >
                {dashboardCopy.error.retryLabel}
              </button>

              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl border px-4 py-2 text-sm transition-colors"
                style={quietButtonStyle}
              >
                Criar link
              </Link>

              <Link
                href="/help"
                className="rounded-xl border px-4 py-2 text-sm transition-colors"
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
  const hasData = !viewModel.emptyState.isEmpty;
  const isCollectionPaused =
    hasData &&
    (totalTrackingLinksCount ?? 0) > 0 &&
    (activeTrackingLinksCount ?? 0) === 0;
  const headerTitle = hasData
    ? isCollectionPaused
      ? dashboardCopy.header.paused.title
      : dashboardCopy.header.normal.title
    : dashboardCopy.header.empty.title;
  const headerSubtitle = hasData
    ? isCollectionPaused
      ? dashboardCopy.header.paused.subtitle
      : dashboardCopy.header.normal.subtitle
    : dashboardCopy.header.empty.subtitle;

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
          className="relative mt-4 overflow-hidden rounded-[32px] border p-8 sm:p-10"
          style={heroCardStyle}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              background:
                "linear-gradient(90deg, transparent, color-mix(in srgb, var(--oa-primary) 28%, transparent 72%), transparent)",
            }}
          />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p
                className="text-xs uppercase tracking-[0.22em]"
                style={{ color: "var(--oa-primary-light)" }}
              >
                {dashboardCopy.header.eyebrow}
              </p>
              <h1
                className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {headerTitle}
              </h1>
              <p
                className="mt-4 max-w-2xl text-sm leading-7 sm:text-base"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                {headerSubtitle}
              </p>
            </div>

            <div className="grid w-full max-w-xl gap-3 sm:grid-cols-3">
              <SummaryChip label="Anúncios" value={viewModel.hero.totalAds} />
              <SummaryChip
                label="Zona ativa"
                value={viewModel.table.isFiltered ? "Filtrada" : "Completa"}
              />
              <SummaryChip
                label="Leitura"
                value={viewModel.emptyState.isEmpty ? "Inicial" : "Disponível"}
              />
            </div>
          </div>
        </section>

        {viewModel.hero.serverWarning ? (
          <div
            className="mt-6 rounded-2xl border px-4 py-3 text-sm"
            style={warningBannerStyle}
          >
            <span style={{ color: "var(--oa-primary-light)" }}>
              {viewModel.hero.serverWarning}
            </span>
          </div>
        ) : null}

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
                  className="rounded-xl px-4 py-2 text-sm font-semibold transition-all"
                  style={primaryButtonStyle}
                >
                  {dashboardCopy.empty.primaryCtaLabel}
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl border px-4 py-2 text-sm transition-colors"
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
            {isCollectionPaused ? (
              <section
                className="mt-6 rounded-2xl border px-5 py-4"
                style={pausedBannerStyle}
              >
                <p
                  className="text-xs uppercase tracking-[0.16em]"
                  style={{ color: "var(--oa-primary-light)" }}
                >
                  {dashboardCopy.collectionPaused.eyebrow}
                </p>
                <h2
                  className="mt-2 text-xl font-semibold"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  {dashboardCopy.collectionPaused.title}
                </h2>
                <p
                  className="mt-2 text-sm leading-6"
                  style={{ color: "var(--oa-text-secondary)" }}
                >
                  {dashboardCopy.collectionPaused.description}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    href="/dashboard/tracking-links"
                    className="rounded-xl px-4 py-2 text-sm font-semibold transition-all"
                    style={primaryButtonStyle}
                  >
                    {dashboardCopy.collectionPaused.primaryCtaLabel}
                  </Link>
                </div>
              </section>
            ) : null}

            <DecisionBanner decisionBanner={viewModel.decisionBanner} />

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

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)]">
              <div className="space-y-6">
                <section
                  className="rounded-[32px] border p-5"
                  style={panelCardStyle}
                >
                  <DecisionRadar
                    radar={viewModel.radar}
                    onSelect={setSelectedZone}
                  />
                </section>

                <section
                  className="rounded-[32px] border p-5"
                  style={panelCardStyle}
                >
                  <div className="mb-4">
                    <p
                      className="text-xs uppercase tracking-[0.14em]"
                      style={{ color: "var(--oa-text-muted)" }}
                    >
                      {dashboardCopy.sections.kpis.eyebrow}
                    </p>
                    <h2
                      className="mt-1 text-xl font-semibold"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {dashboardCopy.sections.kpis.title}
                    </h2>
                  </div>
                  <KpiStrip kpis={viewModel.kpis} />
                </section>

                <section
                  className="rounded-[32px] border p-5"
                  style={panelCardStyle}
                >
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p
                        className="text-xs uppercase tracking-[0.14em]"
                        style={{ color: "var(--oa-text-muted)" }}
                      >
                        {dashboardCopy.sections.table.eyebrow}
                      </p>
                      <h2
                        className="mt-1 text-xl font-semibold"
                        style={{ color: "var(--oa-text-primary)" }}
                      >
                        {dashboardCopy.sections.table.title}
                      </h2>
                    </div>

                    {viewModel.table.isFiltered ? (
                      <p
                        className="text-sm"
                        style={{ color: "var(--oa-text-muted)" }}
                      >
                        {dashboardCopy.sections.table.activeFilterPrefix}{" "}
                        {dashboardCopy.radarZoneLabels[
                          viewModel.table
                            .selectedZone as keyof typeof dashboardCopy.radarZoneLabels
                        ] || viewModel.table.selectedZone}
                      </p>
                    ) : null}
                  </div>

                  <DecisionTable table={viewModel.table} />
                </section>
              </div>

              <aside className="space-y-6">
                <section
                  className="rounded-[32px] border p-5"
                  style={panelCardStyle}
                >
                  <div className="mb-4">
                    <p
                      className="text-xs uppercase tracking-[0.14em]"
                      style={{ color: "var(--oa-text-muted)" }}
                    >
                      {dashboardCopy.sections.insights.eyebrow}
                    </p>
                    <h2
                      className="mt-1 text-xl font-semibold"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {dashboardCopy.sections.insights.title}
                    </h2>
                  </div>

                  <InsightFeed insights={viewModel.insights.items} />
                </section>
              </aside>
            </div>

            <section
              className="mt-6 rounded-[24px] border p-5"
              style={nextStepStyle}
            >
              <p
                className="text-sm font-semibold"
                style={{ color: "var(--oa-primary-light)" }}
              >
                {dashboardCopy.nextStep.eyebrow}
              </p>
              <p
                className="mt-2 max-w-3xl text-sm leading-6"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {isCollectionPaused
                  ? dashboardCopy.nextStep.pausedBody
                  : dashboardCopy.nextStep.normalBody}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl px-4 py-2 text-sm font-semibold transition-all"
                  style={primaryButtonStyle}
                >
                  {dashboardCopy.nextStep.primaryCtaLabel}
                </Link>
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl border px-4 py-2 text-sm transition-colors"
                  style={secondaryButtonStyle}
                >
                  {dashboardCopy.nextStep.secondaryCtaLabel}
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}