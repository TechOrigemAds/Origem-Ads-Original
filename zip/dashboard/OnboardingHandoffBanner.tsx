"use client";

import { useTransition } from "react";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";

type OnboardingHandoffBannerProps = {
  headline: string;
  summary: string;
  nextAction: string;
  confidenceLevel: "low" | "medium" | "high" | null;
  onDismiss: () => Promise<void>;
};

function confidenceLabel(value: "low" | "medium" | "high" | null) {
  if (value === "high") {
    return dashboardCopy.handoff.confidenceLabels.high;
  }
  if (value === "medium") {
    return dashboardCopy.handoff.confidenceLabels.medium;
  }
  if (value === "low") {
    return dashboardCopy.handoff.confidenceLabels.low;
  }
  return dashboardCopy.handoff.confidenceLabels.fallback;
}

export function OnboardingHandoffBanner({
  headline,
  summary,
  nextAction,
  confidenceLevel,
  onDismiss,
}: OnboardingHandoffBannerProps) {
  const [pending, startTransition] = useTransition();

  return (
    <section className="mb-4 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-cyan-200">
            {dashboardCopy.handoff.eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-white">{headline}</h2>
        </div>
        <button
          type="button"
          className="text-xs text-cyan-200 hover:text-white disabled:opacity-60"
          onClick={() =>
            startTransition(() => {
              void onDismiss();
            })
          }
          disabled={pending}
        >
          {dashboardCopy.handoff.dismissLabel}
        </button>
      </div>

      <div className="mt-3">
        <p className="text-xs uppercase tracking-wide text-slate-400">
          {dashboardCopy.handoff.meaningLabel}
        </p>
        <p className="mt-2 text-sm text-slate-200">{summary}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-100">
          {confidenceLabel(confidenceLevel)}
        </span>
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/30 p-4">
        <p className="text-xs uppercase tracking-wide text-slate-400">
          {dashboardCopy.handoff.actionLabel}
        </p>
        <p className="mt-2 text-sm text-slate-100">{nextAction}</p>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-xs uppercase tracking-wide text-slate-400">
          {dashboardCopy.handoff.continuationLabel}
        </p>
        <p className="mt-2 text-sm text-slate-200">
          {dashboardCopy.handoff.continuationBody}
        </p>
      </div>
    </section>
  );
}
