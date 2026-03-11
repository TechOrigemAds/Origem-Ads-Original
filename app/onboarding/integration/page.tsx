import { OnboardingStepContent } from "@/app/onboarding/_components/onboarding-step-content";
import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingIntegrationPage() {
  const copy = onboardingCopy.steps.integration;

  return (
    <OnboardingStepShell
      step="integration"
      title={copy.title}
      subtitle={copy.subtitle}
      primaryCtaLabel={copy.primaryCtaLabel}
      primaryCtaHref="/onboarding/setup"
      secondaryCtaLabel={copy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/goal"
    >
      <OnboardingStepContent step="integration" body={copy.description} />
    </OnboardingStepShell>
  );
}
