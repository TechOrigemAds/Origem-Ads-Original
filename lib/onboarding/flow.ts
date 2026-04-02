export const ONBOARDING_STEPS = [
  "legal",
  "goal",
  "integration",
  "setup",
  "sync",
  "insight",
] as const;

export const PRIMARY_ONBOARDING_STEPS = [
  "goal",
  "integration",
  "insight",
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];
export type PrimaryOnboardingStepId = (typeof PRIMARY_ONBOARDING_STEPS)[number];

export type OnboardingProgressState = {
  currentStep: PrimaryOnboardingStepId;
  completedSteps: PrimaryOnboardingStepId[];
  legalAccepted: boolean;
};

export const DEFAULT_ONBOARDING_STEP: PrimaryOnboardingStepId = "goal";

export function createInitialOnboardingProgress(): OnboardingProgressState {
  return {
    currentStep: DEFAULT_ONBOARDING_STEP,
    completedSteps: [],
    legalAccepted: false,
  };
}

export function isPrimaryOnboardingStep(
  value: unknown
): value is PrimaryOnboardingStepId {
  return (
    typeof value === "string" &&
    PRIMARY_ONBOARDING_STEPS.includes(value as PrimaryOnboardingStepId)
  );
}

export function toPrimaryOnboardingStep(
  step: OnboardingStepId
): PrimaryOnboardingStepId {
  if (step === "integration" || step === "setup" || step === "sync") {
    return "integration";
  }

  if (step === "insight") {
    return "insight";
  }

  return "goal";
}

export function getStepIndex(
  step: OnboardingStepId | PrimaryOnboardingStepId
): number {
  return PRIMARY_ONBOARDING_STEPS.indexOf(
    toPrimaryOnboardingStep(step as OnboardingStepId)
  );
}

export function isStepCompleted(
  state: OnboardingProgressState,
  step: PrimaryOnboardingStepId
): boolean {
  return state.completedSteps.includes(step);
}

export function stepToPath(step: OnboardingStepId): string {
  if (step === "insight") {
    return "/preview";
  }

  return "/dashboard/tracking-links/new";
}

export function resolveNextOnboardingStep(
  state: OnboardingProgressState,
  fromStep?: OnboardingStepId
): PrimaryOnboardingStepId {
  const baseStep = fromStep ?? state.currentStep;

  if (baseStep === "legal") {
    return "goal";
  }

  if (baseStep === "setup" || baseStep === "sync") {
    return "insight";
  }

  const currentIndex = getStepIndex(baseStep);
  const nextIndex = Math.min(
    currentIndex + 1,
    PRIMARY_ONBOARDING_STEPS.length - 1
  );
  return PRIMARY_ONBOARDING_STEPS[nextIndex];
}

export function resolveNextOnboardingPath(
  state: OnboardingProgressState,
  fromStep?: OnboardingStepId
): string {
  const nextStep = resolveNextOnboardingStep(state, fromStep);

  if (nextStep === "insight") {
    return "/preview";
  }

  return "/dashboard/tracking-links/new";
}

export function resolveLegacyActivationPath(): string {
  return "/dashboard/tracking-links/new";
}