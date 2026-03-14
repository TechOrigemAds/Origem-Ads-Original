import { OnboardingStepContent } from "@/app/onboarding/_components/onboarding-step-content";
import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingLegalPage() {
  const copy = onboardingCopy.steps.legal;

  return (
    <OnboardingStepShell
      step="legal"
      title={copy.title}
      subtitle={copy.subtitle}
      primaryCtaLabel={copy.primaryCtaLabel}
      primaryCtaHref="/onboarding/goal"
      hidePrimaryCta
      secondaryCtaLabel={copy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding"
    >
      <OnboardingStepContent step="legal" legalAction body={copy.description} />
    </OnboardingStepShell>
  );
}
