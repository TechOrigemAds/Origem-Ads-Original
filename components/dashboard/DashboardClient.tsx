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
      // Keep banner visible when dismiss persistence fails.
    }
  }

  if (loading) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050b18] px-4 py-10 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.16),transparent_35%)]"
        />
        <div className="relative mx-auto max-w-6xl">
          <ProductNav />
          <div className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 text-center shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-emerald-200">
              {dashboardCopy.loading.eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-white">
              {dashboardCopy.loading.title}
            </h1>
            <p className="mt-3 text-sm text-slate-300">
              {dashboardCopy.loading.subtitle}
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !overview) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050b18] px-4 py-10 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(244,63,94,0.12),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.16),transparent_40%)]"
        />
        <div className="relative mx-auto max-w-6xl">
          <ProductNav />
          <div className="mx-auto max-w-3xl rounded-3xl border border-rose-400/30 bg-slate-950/80 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-rose-200">
              {dashboardCopy.error.eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-white">
              {dashboardCopy.error.title}
            </h1>
            <p className="mt-3 text-sm text-rose-200">
              {error || dashboardCopy.error.fallbackMessage}
            </p>
            {serverWarning ? (
              <p className="mt-3 text-sm text-amber-200">{serverWarning}</p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950"
              >
                {dashboardCopy.error.retryLabel}
              </button>
              <Link
                href="/setup"
                className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
              >
                {dashboardCopy.error.activationLabel}
              </Link>
              <Link
                href="/help"
                className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
              >
                {dashboardCopy.error.helpLabel}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const viewModel = buildDashboardViewModel({
    overview,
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

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050b18] px-4 py-8 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.10),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.18),transparent_38%)]"
      />
      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <header className="mb-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-200">
                {dashboardCopy.header.eyebrow}
              </p>
              <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
                {dashboardCopy.header.title}
              </h1>
              <p className="mt-3 max-w-3xl text-sm text-slate-300">
                {dashboardCopy.header.subtitle}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                {dashboardCopy.header.monitoredAdsLabel}
              </p>
              <p className="mt-1 text-2xl font-semibold text-white">
                {viewModel.hero.totalAds}
              </p>
            </div>
          </div>
        </header>

        {viewModel.hero.serverWarning ? (
          <div className="mb-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            {viewModel.hero.serverWarning}
          </div>
        ) : null}

        <section className="mb-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.14em] text-cyan-200">
            {dashboardCopy.header.summaryEyebrow}
          </p>
          <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
            <div>
              <h2 className="text-xl font-semibold text-white">
                {dashboardCopy.header.summaryTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                {dashboardCopy.header.subtitle}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {dashboardCopy.header.summaryCards.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
                >
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-2 text-sm text-slate-300">{item.body}</p>
                </div>
              ))}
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

            <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                {dashboardCopy.empty.eyebrow}
              </p>
              <h2 className="mt-3 text-3xl font-semibold text-white">
                {dashboardCopy.empty.title}
              </h2>
              <p className="mt-3 max-w-2xl text-sm text-slate-300">
                {dashboardCopy.empty.description}
              </p>
              <p className="mt-3 max-w-2xl text-sm text-slate-400">
                {dashboardCopy.empty.followUpNote}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/connect-ads"
                  className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
                >
                  {dashboardCopy.empty.primaryCtaLabel}
                </Link>
                <Link
                  href="/setup"
                  className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white"
                >
                  {dashboardCopy.empty.secondaryCtaLabel}
                </Link>
              </div>
            </section>
          </>
        ) : (
          <>
            <DecisionBanner decisionBanner={viewModel.decisionBanner} />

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
                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                        {dashboardCopy.sections.radar.eyebrow}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-white">
                        {dashboardCopy.sections.radar.title}
                      </h2>
                    </div>
                    <p className="text-sm text-slate-400">
                      {dashboardCopy.sections.radar.hint}
                    </p>
                  </div>
                  <DecisionRadar
                    radar={viewModel.radar}
                    onSelect={setSelectedZone}
                  />
                </section>

                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      {dashboardCopy.sections.kpis.eyebrow}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {dashboardCopy.sections.kpis.title}
                    </h2>
                  </div>
                  <KpiStrip kpis={viewModel.kpis} />
                </section>

                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                        {dashboardCopy.sections.table.eyebrow}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-white">
                        {dashboardCopy.sections.table.title}
                      </h2>
                    </div>
                    {viewModel.table.isFiltered ? (
                      <p className="text-sm text-slate-400">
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
                <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-5 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">
                      {dashboardCopy.sections.insights.eyebrow}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {dashboardCopy.sections.insights.title}
                    </h2>
                  </div>
                  <InsightFeed insights={viewModel.insights} />
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
