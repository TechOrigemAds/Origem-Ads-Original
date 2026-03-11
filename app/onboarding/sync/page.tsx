import { OnboardingStepContent } from "@/app/onboarding/_components/onboarding-step-content";
import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingSyncPage() {
  const copy = onboardingCopy.steps.sync;

  return (
    <OnboardingStepShell
      step="sync"
      title={copy.title}
      subtitle={copy.subtitle}
      primaryCtaLabel={copy.primaryCtaLabel}
      primaryCtaHref="/onboarding/insight"
      secondaryCtaLabel={copy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/setup"
    >
      <OnboardingStepContent step="sync" body={copy.description} />
    </OnboardingStepShell>
  );
}
