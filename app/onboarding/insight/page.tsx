import { OnboardingStepContent } from "@/app/onboarding/_components/onboarding-step-content";
import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingInsightPage() {
  const copy = onboardingCopy.steps.insight;

  return (
    <OnboardingStepShell
      step="insight"
      title={copy.title}
      subtitle={copy.subtitle}
      primaryCtaLabel={copy.primaryCtaLabel}
      primaryCtaHref="/dashboard"
      secondaryCtaLabel={copy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/sync"
    >
      <OnboardingStepContent step="insight" body={copy.description} />
    </OnboardingStepShell>
  );
}
