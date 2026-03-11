import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { saveSetupAction } from "@/app/onboarding/setup/actions";
import { SetupSubmitButton } from "@/app/onboarding/setup/setup-submit-button";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";
import { getSetupContext } from "@/lib/onboarding/setup-context";

export default async function OnboardingSetupPage() {
  const stepCopy = onboardingCopy.steps.setup;
  const formCopy = onboardingCopy.setupForm;

  const context = await getSetupContext();

  return (
    <OnboardingStepShell
      step="setup"
      title={stepCopy.title}
      subtitle={stepCopy.subtitle}
      primaryCtaLabel={stepCopy.primaryCtaLabel}
      primaryCtaHref="/onboarding/sync"
      hidePrimaryCta
      secondaryCtaLabel={stepCopy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/integration"
    >
      <form action={saveSetupAction} className="space-y-6">
        <div>
          <p className="text-sm text-slate-300">{stepCopy.description}</p>
        </div>

        <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div>
            <p className="text-sm text-slate-400">{formCopy.diagnosisLabel}</p>
            <p className="mt-1 text-lg font-semibold text-slate-100">
              {formCopy.modes[context.recommendedMode]}
            </p>
            <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
              {formCopy.recommendedModeLabel}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">{formCopy.goalLabel}</p>
              <p className="mt-2 text-sm text-slate-100">{context.goal ?? "-"}</p>
            </div>

            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.integrationStatusLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">
                {formCopy.statusLabels[context.integrationStatus]}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {formCopy.recommendedActionsLabel}
            </p>

            <ul className="mt-3 space-y-2 text-sm text-slate-100">
              {context.recommendedActions.map((action) => (
                <li key={action} className="flex gap-2">
                  <span>-</span>
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <input type="hidden" name="setup_mode" value={context.recommendedMode} />
        <input type="hidden" name="goal_snapshot" value={context.goal ?? ""} />
        <input
          type="hidden"
          name="integration_status_snapshot"
          value={context.integrationStatus}
        />
        <input
          type="hidden"
          name="recommended_actions_json"
          value={JSON.stringify(context.recommendedActions)}
        />

        <SetupSubmitButton
          label={formCopy.submitLabel}
          pendingLabel={formCopy.submittingLabel}
        />
      </form>
    </OnboardingStepShell>
  );
}
