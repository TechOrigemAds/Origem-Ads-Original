"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import {
  PRIMARY_ONBOARDING_STEPS,
  getStepIndex,
  type OnboardingStepId,
  toPrimaryOnboardingStep,
} from "@/lib/onboarding/flow";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";
import { useOnboardingProgress } from "@/lib/onboarding/state";

type OnboardingStepShellProps = {
  step: OnboardingStepId;
  title: string;
  subtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  hidePrimaryCta?: boolean;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  showLegacyCta?: boolean;
  children: ReactNode;
};

export function OnboardingStepShell({
  step,
  title,
  subtitle,
  primaryCtaLabel,
  primaryCtaHref,
  hidePrimaryCta = false,
  secondaryCtaLabel,
  secondaryCtaHref,
  showLegacyCta = false,
  children,
}: OnboardingStepShellProps) {
  const { state, setCurrentStep } = useOnboardingProgress();

  useEffect(() => {
    setCurrentStep(step);
  }, [setCurrentStep, step]);

  const currentIndex = getStepIndex(step);
  const progress = ((currentIndex + 1) / PRIMARY_ONBOARDING_STEPS.length) * 100;
  const activeStep = toPrimaryOnboardingStep(step);

  return (
    <main className="min-h-screen bg-[#050b18] px-6 py-10 text-slate-100">
      <div className="mx-auto w-full max-w-4xl">
        <header className="mb-6 rounded-2xl border border-blue-400/25 bg-blue-500/10 p-6">
          <p className="text-xs uppercase tracking-[0.1em] text-blue-200">{onboardingCopy.common.eyebrow}</p>
          <p className="mt-2 text-xs uppercase tracking-[0.14em] text-slate-300">
            Passo {currentIndex + 1} de {PRIMARY_ONBOARDING_STEPS.length}
          </p>
          <h1 className="mt-2 text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-slate-300">{subtitle}</p>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-900/80">
            <div className="h-full rounded-full bg-cyan-400 transition-all" style={{ width: `${progress}%` }} />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PRIMARY_ONBOARDING_STEPS.map((stepId, index) => {
              const completed = state.completedSteps.includes(stepId);
              const active = stepId === activeStep;

              return (
                <div
                  key={stepId}
                  className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold uppercase tracking-[0.08em] ${
                    active
                      ? "border-cyan-300 bg-cyan-500/20 text-cyan-100"
                      : completed
                        ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                        : index < currentIndex
                        ? "border-slate-600 bg-slate-900/80 text-slate-300"
                        : "border-slate-700 bg-slate-900/50 text-slate-400"
                  }`}
                >
                  {onboardingCopy.common.stepLabels[stepId]}
                </div>
              );
            })}
          </div>
        </header>

        <section className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-6">{children}</section>

        <footer className="mt-6 flex flex-wrap gap-3">
          {hidePrimaryCta ? null : (
            <Link
              href={primaryCtaHref}
              className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
            >
              {primaryCtaLabel}
            </Link>
          )}

          {secondaryCtaLabel && secondaryCtaHref ? (
            <Link
              href={secondaryCtaHref}
              className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white"
            >
              {secondaryCtaLabel}
            </Link>
          ) : null}

          {showLegacyCta ? (
            <Link
              href="/connect-ads"
              className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300"
            >
              {onboardingCopy.common.legacyCtaLabel}
            </Link>
          ) : null}
        </footer>
      </div>
    </main>
  );
}
