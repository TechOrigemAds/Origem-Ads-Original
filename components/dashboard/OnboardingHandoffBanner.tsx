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
    <section className="oa-panel mb-4 border-[rgba(34,91,216,0.16)] bg-[rgba(34,91,216,0.08)] p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="oa-eyebrow text-[var(--oa-accent-strong)]">{dashboardCopy.handoff.eyebrow}</p>
          <h2 className="mt-3 text-2xl font-semibold text-[var(--oa-ink-strong)]">{headline}</h2>
        </div>
        <button
          type="button"
          className="text-xs text-[var(--oa-accent-strong)] hover:text-[var(--oa-ink-strong)] disabled:opacity-60"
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
        <p className="text-xs uppercase tracking-wide text-[var(--oa-muted-soft)]">
          {dashboardCopy.handoff.meaningLabel}
        </p>
        <p className="mt-2 text-sm text-[var(--oa-ink)]">{summary}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <span className="rounded-full border border-[var(--oa-border)] bg-white/80 px-3 py-1 text-xs text-[var(--oa-ink)]">
          {confidenceLabel(confidenceLevel)}
        </span>
      </div>

      <div className="mt-5 rounded-xl border border-[var(--oa-border)] bg-white/80 p-4">
        <p className="text-xs uppercase tracking-wide text-[var(--oa-muted-soft)]">
          {dashboardCopy.handoff.actionLabel}
        </p>
        <p className="mt-2 text-sm text-[var(--oa-ink-strong)]">{nextAction}</p>
      </div>

      <div className="mt-4 rounded-xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] p-4">
        <p className="text-xs uppercase tracking-wide text-[var(--oa-muted-soft)]">
          {dashboardCopy.handoff.continuationLabel}
        </p>
        <p className="mt-2 text-sm text-[var(--oa-muted)]">
          {dashboardCopy.handoff.continuationBody}
        </p>
      </div>
    </section>
  );
}
