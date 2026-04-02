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
      // Keep banner visible when dismiss persistence fails.
    }
  }

  if (loading) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-10 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.18),transparent_35%)]"
        />
        <div className="relative mx-auto max-w-6xl">
          <ProductNav />
          <div className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]">
              {dashboardCopy.loading.eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1]">
              {dashboardCopy.loading.title}
            </h1>
            <p className="mt-3 text-sm text-[#D5C4AB]/80">
              {dashboardCopy.loading.subtitle}
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !overview) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-10 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(244,63,94,0.10),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(255,184,0,0.10),transparent_40%)]"
        />
        <div className="relative mx-auto max-w-6xl">
          <ProductNav />
          <div className="mx-auto max-w-3xl rounded-3xl border border-rose-400/25 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-rose-200">
              {dashboardCopy.error.eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1]">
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
                className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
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
    <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-8 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.20),transparent_38%)]"
      />

      <div className="relative mx-auto max-w-7xl">
        <ProductNav />

        <header className="mb-6 rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]">
                {dashboardCopy.header.eyebrow}
              </p>
              <h1 className="mt-2 text-3xl font-semibold text-[#E5E2E1] sm:text-4xl">
                {dashboardCopy.header.summaryTitle}
              </h1>
              <p className="mt-3 max-w-3xl text-sm text-[#D5C4AB]/80">
                {dashboardCopy.header.subtitle}
              </p>
            </div>

            <div className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/80 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                {dashboardCopy.header.monitoredAdsLabel}
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#E5E2E1]">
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

        <section className="mb-6 rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]">
            {dashboardCopy.header.summaryEyebrow}
          </p>

          <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
            <div>
              <h2 className="text-xl font-semibold text-[#E5E2E1]">
                {dashboardCopy.header.summaryTitle}
              </h2>
              <p className="mt-2 text-sm text-[#D5C4AB]/80">
                {dashboardCopy.header.subtitle}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {dashboardCopy.header.summaryCards.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 px-4 py-3"
                >
                  <p className="text-sm font-semibold text-[#E5E2E1]">
                    {item.title}
                  </p>
                  <p className="mt-2 text-sm text-[#D5C4AB]/80">{item.body}</p>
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

            <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
              <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]/60">
                Começo do produto
              </p>
              <h2 className="mt-3 text-3xl font-semibold text-[#E5E2E1]">
                Antes do painel, crie seu primeiro link
              </h2>
              <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/80">
                O painel fica forte quando seus links começam a alimentar a
                leitura. O primeiro passo útil agora é criar um link para seu
                anúncio, campanha ou canal.
              </p>
              <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/65">
                Depois de colocar o link em circulação, volte para acompanhar o
                que merece atenção e o que pode virar decisão.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/tracking-links/new"
                  className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
                >
                  Criar link
                </Link>

                <Link
                  href="/dashboard/tracking-links"
                  className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
                >
                  Ver meus links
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
                <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
                  <DecisionRadar radar={viewModel.radar} onSelect={setSelectedZone} />
                </section>

                <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                      {dashboardCopy.sections.kpis.eyebrow}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-[#E5E2E1]">
                      {dashboardCopy.sections.kpis.title}
                    </h2>
                  </div>
                  <KpiStrip kpis={viewModel.kpis} />
                </section>

                <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                        {dashboardCopy.sections.table.eyebrow}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-[#E5E2E1]">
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
                <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
                  <div className="mb-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                      {dashboardCopy.sections.insights.eyebrow}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-[#E5E2E1]">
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