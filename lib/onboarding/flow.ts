export const ONBOARDING_STEPS = [
  "legal",
  "goal",
  "integration",
  "setup",
  "sync",
  "insight",
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export type OnboardingProgressState = {
  currentStep: OnboardingStepId;
  completedSteps: OnboardingStepId[];
  legalAccepted: boolean;
};

export const DEFAULT_ONBOARDING_STEP: OnboardingStepId = "legal";

export function createInitialOnboardingProgress(): OnboardingProgressState {
  return {
    currentStep: DEFAULT_ONBOARDING_STEP,
    completedSteps: [],
    legalAccepted: false,
  };
}

export function getStepIndex(step: OnboardingStepId): number {
  return ONBOARDING_STEPS.indexOf(step);
}

export function isStepCompleted(
  state: OnboardingProgressState,
  step: OnboardingStepId
): boolean {
  return state.completedSteps.includes(step);
}

export function stepToPath(step: OnboardingStepId): string {
  return `/onboarding/${step}`;
}

export function resolveNextOnboardingStep(
  state: OnboardingProgressState,
  fromStep?: OnboardingStepId
): OnboardingStepId {
  if (!state.legalAccepted) {
    return "legal";
  }

  const baseStep = fromStep ?? state.currentStep;
  const currentIndex = getStepIndex(baseStep);
  const nextIndex = Math.min(currentIndex + 1, ONBOARDING_STEPS.length - 1);
  return ONBOARDING_STEPS[nextIndex];
}

export function resolveNextOnboardingPath(
  state: OnboardingProgressState,
  fromStep?: OnboardingStepId
): string {
  return stepToPath(resolveNextOnboardingStep(state, fromStep));
}

export function resolveLegacyActivationPath(): string {
  return "/connect-ads";
}
