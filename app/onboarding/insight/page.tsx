import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { saveInsightAction } from "@/app/onboarding/insight/actions";
import { InsightSubmitButton } from "@/app/onboarding/insight/insight-submit-button";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";
import { getInsightContext } from "@/lib/onboarding/insight-context";

export default async function OnboardingInsightPage() {
  const stepCopy = onboardingCopy.steps.insight;
  const formCopy = onboardingCopy.insightForm;
  const context = await getInsightContext();

  return (
    <OnboardingStepShell
      step="insight"
      title={stepCopy.title}
      subtitle={stepCopy.subtitle}
      primaryCtaLabel={stepCopy.primaryCtaLabel}
      primaryCtaHref="/dashboard"
      hidePrimaryCta
      secondaryCtaLabel={stepCopy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/integration"
    >
      <form action={saveInsightAction} className="space-y-6">
        <div>
          <p className="text-sm text-slate-300">{stepCopy.description}</p>
        </div>

        <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div>
            <p className="text-sm text-slate-400">{formCopy.diagnosisLabel}</p>
          </div>

          <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {formCopy.headlineLabel}
            </p>
            <p className="mt-2 text-lg font-semibold text-slate-100">{context.headline}</p>
          </div>

          <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {formCopy.summaryLabel}
            </p>
            <p className="mt-2 text-sm text-slate-100">{context.summary}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.nextActionLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">{context.nextAction}</p>
            </div>

            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.confidenceLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">
                {formCopy.confidenceLabels[context.confidenceLevel]}
              </p>
            </div>
          </div>
        </div>

        <input type="hidden" name="headline" value={context.headline} />
        <input type="hidden" name="summary" value={context.summary} />
        <input type="hidden" name="next_action" value={context.nextAction} />
        <input type="hidden" name="confidence_level" value={context.confidenceLevel} />
        <input type="hidden" name="setup_mode_snapshot" value={context.setupMode} />
        <input type="hidden" name="goal_snapshot" value={context.goal ?? ""} />
        <input
          type="hidden"
          name="integration_status_snapshot"
          value={context.integrationStatus}
        />
        <input type="hidden" name="sync_status_snapshot" value={context.syncStatus} />

        <InsightSubmitButton
          label={formCopy.submitLabel}
          pendingLabel={formCopy.submittingLabel}
        />
      </form>
    </OnboardingStepShell>
  );
}
