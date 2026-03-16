"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { dismissDashboardHandoffAction } from "@/app/dashboard/actions";
import { ActivationCard } from "@/components/dashboard/ActivationCard";
import DecisionBanner from "@/components/dashboard/DecisionBanner";
import DashboardPlanStrip from "@/components/dashboard/DashboardPlanStrip";
import DecisionRadar from "@/components/dashboard/DecisionRadar";
import DecisionTable from "@/components/dashboard/DecisionTable";
import InsightFeed from "@/components/dashboard/InsightFeed";
import KpiStrip from "@/components/dashboard/KpiStrip";
import { OnboardingHandoffBanner } from "@/components/dashboard/OnboardingHandoffBanner";
import ProductShell from "@/components/shells/ProductShell";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import type { ActivationContext } from "@/lib/dashboard/activation-context";
import {
  deriveDashboardConfidence,
  fetchDashboardEvidenceCounts,
  type DashboardConfidenceModel,
} from "@/lib/dashboard/confidence";
import type { DashboardHandoffContext } from "@/lib/dashboard/handoff-context";
import { normalizeDashboardOverview } from "@/lib/dashboard/overview";
import { buildDashboardViewModel } from "@/lib/dashboard/view-model";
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

function fallbackConfidence(): DashboardConfidenceModel {
  return {
    level: "initial",
    label: dashboardCopy.banner.confidenceLevels.initial,
    reason: dashboardCopy.banner.confidenceReasons.initial,
  };
}

export default function DashboardClient({
  handoff,
  activation,
  serverWarning,
}: DashboardClientProps) {
  const [overview, setOverview] = useState<ReturnType<typeof normalizeDashboardOverview>>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [confidence, setConfidence] = useState<DashboardConfidenceModel>(fallbackConfidence());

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

      const [response, evidence] = await Promise.all([
        fetch("/api/dashboard/overview", {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }),
        fetchDashboardEvidenceCounts(supabase),
      ]);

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
      setConfidence(
        deriveDashboardConfidence({
          overview: normalizedOverview,
          evidence,
        })
      );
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
      // Keep banner visible when dismiss persistence fails.
    }
  }

  if (loading) {
    return (
      <ProductShell>
        <section className="oa-panel mx-auto max-w-4xl px-8 py-10 text-center">
          <p className="oa-eyebrow">{dashboardCopy.loading.eyebrow}</p>
          <h1 className="mt-4 text-3xl font-semibold text-[var(--oa-ink-strong)]">
            {dashboardCopy.loading.title}
          </h1>
          <p className="mt-3 text-sm text-[var(--oa-muted)]">
            {dashboardCopy.loading.subtitle}
          </p>
        </section>
      </ProductShell>
    );
  }

  if (error || !overview) {
    return (
      <ProductShell>
        <section className="oa-panel mx-auto max-w-4xl border-[rgba(194,65,12,0.16)] px-8 py-10">
          <p className="oa-eyebrow text-[#b45309]">{dashboardCopy.error.eyebrow}</p>
          <h1 className="mt-4 text-3xl font-semibold text-[var(--oa-ink-strong)]">
            {dashboardCopy.error.title}
          </h1>
          <p className="mt-3 text-sm text-[#b45309]">
            {error || dashboardCopy.error.fallbackMessage}
          </p>
          {serverWarning ? (
            <p className="mt-3 text-sm text-[#9a3412]">{serverWarning}</p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="oa-button-primary px-4 py-2 text-sm"
            >
              {dashboardCopy.error.retryLabel}
            </button>
            <Link href="/setup" className="oa-button-secondary px-4 py-2 text-sm">
              {dashboardCopy.error.activationLabel}
            </Link>
            <Link href="/help" className="oa-button-secondary px-4 py-2 text-sm">
              {dashboardCopy.error.helpLabel}
            </Link>
          </div>
        </section>
      </ProductShell>
    );
  }

  const viewModel = buildDashboardViewModel({
    overview,
    confidence,
    selectedZone,
    serverWarning,
  });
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
  const quickReadCards = [
    {
      title: dashboardCopy.header.summaryCards[0]?.title,
      body:
        viewModel.radar.zones.scale_opportunity > 0
          ? `${viewModel.radar.zones.scale_opportunity} anúncio(s) mostram sinal bom agora.`
          : dashboardCopy.header.summaryCards[0]?.body,
    },
    {
      title: dashboardCopy.header.summaryCards[1]?.title,
      body:
        viewModel.radar.zones.money_leak > 0
          ? `${viewModel.radar.zones.money_leak} anúncio(s) podem estar queimando dinheiro.`
          : dashboardCopy.header.summaryCards[1]?.body,
    },
    {
      title: dashboardCopy.header.summaryCards[2]?.title,
      body:
        activation.recommendation ??
        handoff.nextAction ??
        dashboardCopy.header.summaryCards[2]?.body,
    },
  ];

  return (
    <ProductShell>
      <header className="oa-panel mb-6 px-6 py-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="oa-eyebrow">{dashboardCopy.header.eyebrow}</p>
            <h1 className="mt-3 text-3xl font-semibold text-[var(--oa-ink-strong)] sm:text-4xl">
              {dashboardCopy.header.title}
            </h1>
            <p className="mt-3 max-w-3xl text-sm text-[var(--oa-muted)]">
              {dashboardCopy.header.subtitle}
            </p>
          </div>

          <div className="oa-panel-soft px-4 py-3 lg:min-w-[180px]">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--oa-muted-soft)]">
              {dashboardCopy.header.monitoredAdsLabel}
            </p>
            <p className="mt-1 text-2xl font-semibold text-[var(--oa-ink-strong)]">
              {viewModel.hero.totalAds}
            </p>
          </div>
        </div>
      </header>

      {viewModel.hero.serverWarning ? (
        <div className="mb-6 rounded-2xl border border-[rgba(194,65,12,0.16)] bg-[var(--oa-danger-soft)] px-4 py-3 text-sm text-[#9a3412]">
          {viewModel.hero.serverWarning}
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

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
            <section className="oa-panel px-8 py-8">
              <p className="oa-eyebrow">{dashboardCopy.empty.eyebrow}</p>
              <h2 className="mt-4 text-3xl font-semibold text-[var(--oa-ink-strong)]">
                {dashboardCopy.empty.title}
              </h2>
              <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted)]">
                {dashboardCopy.empty.description}
              </p>
              <p className="mt-3 max-w-2xl text-sm text-[var(--oa-muted-soft)]">
                {dashboardCopy.empty.followUpNote}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/connect-ads" className="oa-button-primary px-4 py-2 text-sm">
                  {dashboardCopy.empty.primaryCtaLabel}
                </Link>
                <Link href="/setup" className="oa-button-secondary px-4 py-2 text-sm">
                  {dashboardCopy.empty.secondaryCtaLabel}
                </Link>
              </div>
            </section>

            <DashboardPlanStrip />
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
            <div className="space-y-6">
              <DecisionBanner decisionBanner={viewModel.decisionBanner} />

              <section className="oa-panel px-5 py-5">
                <p className="oa-eyebrow">{dashboardCopy.header.summaryEyebrow}</p>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {quickReadCards.map((item) => (
                    <div key={item.title} className="oa-panel-soft px-4 py-4">
                      <p className="text-sm font-semibold text-[var(--oa-ink-strong)]">
                        {item.title}
                      </p>
                      <p className="mt-2 text-sm text-[var(--oa-muted)]">{item.body}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <DashboardPlanStrip />
          </div>

          {handoffBannerProps ? (
            <OnboardingHandoffBanner
              headline={handoffBannerProps.headline}
              summary={handoffBannerProps.summary}
              nextAction={handoffBannerProps.nextAction}
              confidenceLevel={handoffBannerProps.confidenceLevel}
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
              <section className="oa-panel px-5 py-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="oa-eyebrow">{dashboardCopy.sections.radar.eyebrow}</p>
                    <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                      {dashboardCopy.sections.radar.title}
                    </h2>
                  </div>
                  <p className="text-sm text-[var(--oa-muted)]">
                    {dashboardCopy.sections.radar.hint}
                  </p>
                </div>
                <DecisionRadar radar={viewModel.radar} onSelect={setSelectedZone} />
              </section>

              <section className="oa-panel px-5 py-5">
                <div className="mb-4">
                  <p className="oa-eyebrow">{dashboardCopy.sections.kpis.eyebrow}</p>
                  <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                    {dashboardCopy.sections.kpis.title}
                  </h2>
                </div>
                <KpiStrip kpis={viewModel.kpis} />
              </section>

              <section className="oa-panel px-5 py-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="oa-eyebrow">{dashboardCopy.sections.table.eyebrow}</p>
                    <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                      {dashboardCopy.sections.table.title}
                    </h2>
                  </div>
                  {viewModel.table.isFiltered ? (
                    <p className="text-sm text-[var(--oa-muted)]">
                      {dashboardCopy.sections.table.activeFilterPrefix}{" "}
                      {dashboardCopy.radarZoneLabels[
                        viewModel.table.selectedZone as keyof typeof dashboardCopy.radarZoneLabels
                      ] || viewModel.table.selectedZone}
                    </p>
                  ) : null}
                </div>
                <DecisionTable table={viewModel.table} />
              </section>
            </div>

            <aside className="space-y-6">
              <section className="oa-panel px-5 py-5">
                <div className="mb-4">
                  <p className="oa-eyebrow">{dashboardCopy.sections.insights.eyebrow}</p>
                  <h2 className="mt-2 text-xl font-semibold text-[var(--oa-ink-strong)]">
                    {dashboardCopy.sections.insights.title}
                  </h2>
                </div>
                <InsightFeed insights={viewModel.insights} />
              </section>
            </aside>
          </div>
        </>
      )}
    </ProductShell>
  );
}
