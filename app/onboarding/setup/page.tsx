import { OnboardingStepContent } from "@/app/onboarding/_components/onboarding-step-content";
import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingSetupPage() {
  const copy = onboardingCopy.steps.setup;

  return (
    <OnboardingStepShell
      step="setup"
      title={copy.title}
      subtitle={copy.subtitle}
      primaryCtaLabel={copy.primaryCtaLabel}
      primaryCtaHref="/onboarding/sync"
      secondaryCtaLabel={copy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/integration"
    >
      <OnboardingStepContent step="setup" body={copy.description} />
    </OnboardingStepShell>
  );
}
