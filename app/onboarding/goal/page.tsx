import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { saveGoalAction } from "@/app/onboarding/goal/actions";
import { GoalSubmitButton } from "@/app/onboarding/goal/goal-submit-button";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingGoalPage() {
  const stepCopy = onboardingCopy.steps.goal;
  const formCopy = onboardingCopy.goalForm;

  return (
    <OnboardingStepShell
      step="goal"
      title={stepCopy.title}
      subtitle={stepCopy.subtitle}
      primaryCtaLabel={stepCopy.primaryCtaLabel}
      primaryCtaHref="/onboarding/integration"
      hidePrimaryCta
      secondaryCtaLabel={stepCopy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/legal"
    >
      <form action={saveGoalAction} className="space-y-6">
        <p className="text-sm text-slate-300">{stepCopy.description}</p>

        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-slate-200">{formCopy.primaryGoalLabel}</span>
            <select
              name="primary_goal"
              defaultValue="scale_profit"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-sm text-slate-100"
            >
              <option value="scale_profit">{formCopy.primaryGoalOptions.scale_profit}</option>
              <option value="increase_sales">{formCopy.primaryGoalOptions.increase_sales}</option>
              <option value="reduce_waste">{formCopy.primaryGoalOptions.reduce_waste}</option>
            </select>
          </label>
        </div>

        <GoalSubmitButton label={formCopy.submitLabel} pendingLabel={formCopy.submittingLabel} />
      </form>
    </OnboardingStepShell>
  );
}
