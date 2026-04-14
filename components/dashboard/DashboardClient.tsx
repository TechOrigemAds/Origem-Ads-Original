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
    <div className="rounded-2xl border border-[#514532]/70 bg-[#171717]/85 px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#D5C4AB]/55">
        {label}
      </p>
      <p className="mt-2 text-lg font-semibold text-[#F7F3EE]">{value}</p>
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
      <main className="relative min-h-screen overflow-hidden bg-[#0D0D0D] px-4 py-8 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.20),transparent_38%)]"
        />
        <div className="relative mx-auto max-w-7xl">
          <ProductNav />
          <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 text-center shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              {dashboardCopy.loading.eyebrow}
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              {dashboardCopy.loading.title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/80 sm:text-base">
              {dashboardCopy.loading.subtitle}
            </p>
          </section>
        </div>
      </main>
    );
  }

  if (error || !overview) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#0D0D0D] px-4 py-8 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(244,63,94,0.10),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(255,184,0,0.10),transparent_40%)]"
        />
        <div className="relative mx-auto max-w-7xl">
          <ProductNav />
          <section className="mx-auto mt-4 max-w-3xl rounded-[32px] border border-rose-400/25 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
            <p className="text-xs uppercase tracking-[0.22em] text-rose-200">
              {dashboardCopy.error.eyebrow}
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              {dashboardCopy.error.title}
            </h1>
            <p className="mt-4 text-sm leading-7 text-rose-200">
              {error || dashboardCopy.error.fallbackMessage}
            </p>

            {serverWarning ? (
              <p className="mt-3 text-sm leading-6 text-amber-200">
                {serverWarning}
              </p>
            ) : null}

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
              >
                {dashboardCopy.error.retryLabel}
              </button>

              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
              >
                Criar link
              </Link>

              <Link
                href="/help"
                className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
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
    <main className="relative min-h-screen overflow-hidden bg-[#0D0D0D] px-4 py-8 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.20),transparent_38%)]"
      />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <section className="mt-4 overflow-hidden rounded-[32px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.28),transparent)]" />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
                {dashboardCopy.header.eyebrow}
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
                {headerTitle}
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/80 sm:text-base">
                {headerSubtitle}
              </p>
            </div>

            <div className="grid w-full max-w-xl gap-3 sm:grid-cols-3">
              <SummaryChip
                label="Anúncios"
                value={viewModel.hero.totalAds}
              />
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
          <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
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

            <section className="mt-6 rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
              <p className="text-xs uppercase tracking-[0.22em] text-[#D5C4AB]/60">
                {dashboardCopy.empty.eyebrow}
              </p>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
                {dashboardCopy.empty.title}
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/80 sm:text-base">
                {dashboardCopy.empty.description}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                >
                  {dashboardCopy.empty.primaryCtaLabel}
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
                >
                  {dashboardCopy.empty.secondaryCtaLabel}
                </Link>
              </div>

              <p className="mt-4 max-w-2xl text-sm leading-6 text-[#D5C4AB]/70">
                {dashboardCopy.empty.followUpNote}
              </p>
            </section>
          </>
        ) : (
          <>
            {isCollectionPaused ? (
              <section className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-5 py-4 text-amber-100">
                <p className="text-xs uppercase tracking-[0.16em] text-amber-200">
                  {dashboardCopy.collectionPaused.eyebrow}
                </p>
                <h2 className="mt-2 text-xl font-semibold text-[#F7F3EE]">
                  {dashboardCopy.collectionPaused.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#E9DBBC]">
                  {dashboardCopy.collectionPaused.description}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    href="/dashboard/tracking-links"
                    className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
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
                <section className="rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-5 shadow-[0_26px_80px_rgba(0,0,0,0.34)]">
                  <DecisionRadar radar={viewModel.radar} onSelect={setSelectedZone} />
                </section>

                <section className="rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-5 shadow-[0_26px_80px_rgba(0,0,0,0.34)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                      {dashboardCopy.sections.kpis.eyebrow}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-[#F7F3EE]">
                      {dashboardCopy.sections.kpis.title}
                    </h2>
                  </div>
                  <KpiStrip kpis={viewModel.kpis} />
                </section>

                <section className="rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-5 shadow-[0_26px_80px_rgba(0,0,0,0.34)]">
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                        {dashboardCopy.sections.table.eyebrow}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-[#F7F3EE]">
                        {dashboardCopy.sections.table.title}
                      </h2>
                    </div>

                    {viewModel.table.isFiltered ? (
                      <p className="text-sm text-[#D5C4AB]/70">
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
                <section className="rounded-[32px] border border-[#514532]/75 bg-[linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-5 shadow-[0_26px_80px_rgba(0,0,0,0.34)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                      {dashboardCopy.sections.insights.eyebrow}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-[#F7F3EE]">
                      {dashboardCopy.sections.insights.title}
                    </h2>
                  </div>

                  <InsightFeed insights={viewModel.insights} />
                </section>
              </aside>
            </div>

            <section className="mt-6 rounded-[24px] border border-[#7B5D1D]/70 bg-[#FFB800]/10 p-5">
              <p className="text-sm font-semibold text-[#F7D77A]">
                {dashboardCopy.nextStep.eyebrow}
              </p>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#F7F3EE]">
                {isCollectionPaused
                  ? dashboardCopy.nextStep.pausedBody
                  : dashboardCopy.nextStep.normalBody}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#2A1A00]"
                >
                  {dashboardCopy.nextStep.primaryCtaLabel}
                </Link>
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl border border-[#514532]/80 bg-[#171717] px-4 py-2 text-sm text-[#E5E2E1] transition-colors hover:bg-[#222222]"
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
