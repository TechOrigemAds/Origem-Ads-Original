import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { startSyncAction } from "@/app/onboarding/sync/actions";
import { SyncSubmitButton } from "@/app/onboarding/sync/sync-submit-button";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";
import { getSyncContext } from "@/lib/onboarding/sync-context";

export default async function OnboardingSyncPage() {
  const stepCopy = onboardingCopy.steps.sync;
  const formCopy = onboardingCopy.syncForm;

  const context = await getSyncContext();

  return (
    <OnboardingStepShell
      step="sync"
      title={stepCopy.title}
      subtitle={stepCopy.subtitle}
      primaryCtaLabel={stepCopy.primaryCtaLabel}
      primaryCtaHref="/onboarding/insight"
      hidePrimaryCta
      secondaryCtaLabel={stepCopy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/setup"
    >
      <form action={startSyncAction} className="space-y-6">
        <div>
          <p className="text-sm text-slate-300">{stepCopy.description}</p>
        </div>

        <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div>
            <p className="text-sm text-slate-400">{formCopy.diagnosisLabel}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.syncModeLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">
                {formCopy.modeLabels[context.setupMode]}
              </p>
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

          <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {formCopy.blocksLabel}
            </p>

            <ul className="mt-3 space-y-2 text-sm text-slate-100">
              {context.syncSummary.blocks.map((block) => (
                <li key={block} className="flex gap-2">
                  <span>-</span>
                  <span>{block}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <input type="hidden" name="sync_mode" value={context.setupMode} />
        <input type="hidden" name="confidence_level" value={context.confidenceLevel} />
        <input
          type="hidden"
          name="sync_summary_json"
          value={JSON.stringify(context.syncSummary)}
        />

        <SyncSubmitButton
          label={formCopy.submitLabel}
          pendingLabel={formCopy.submittingLabel}
        />
      </form>
    </OnboardingStepShell>
  );
}
