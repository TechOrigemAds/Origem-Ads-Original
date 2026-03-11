"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createInitialOnboardingProgress,
  resolveNextOnboardingStep,
  type OnboardingProgressState,
  type OnboardingStepId,
} from "@/lib/onboarding/flow";

const STORAGE_KEY = "origem_onboarding_progress_v1";

type OnboardingContextValue = {
  state: OnboardingProgressState;
  setCurrentStep: (step: OnboardingStepId) => void;
  markStepComplete: (step: OnboardingStepId) => void;
  acceptLegal: () => void;
  reset: () => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function normalizeState(value: unknown): OnboardingProgressState {
  const initial = createInitialOnboardingProgress();

  if (!value || typeof value !== "object") {
    return initial;
  }

  const candidate = value as Partial<OnboardingProgressState>;
  const completedSteps = Array.isArray(candidate.completedSteps)
    ? candidate.completedSteps.filter((step): step is OnboardingStepId =>
        ["legal", "goal", "integration", "setup", "sync", "insight"].includes(step)
      )
    : [];

  const currentStep = ["legal", "goal", "integration", "setup", "sync", "insight"].includes(
    candidate.currentStep as string
  )
    ? (candidate.currentStep as OnboardingStepId)
    : initial.currentStep;

  return {
    currentStep,
    completedSteps,
    legalAccepted: Boolean(candidate.legalAccepted),
  };
}

export function OnboardingProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OnboardingProgressState>(() => {
    if (typeof window === "undefined") {
      return createInitialOnboardingProgress();
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return createInitialOnboardingProgress();
      }

      return normalizeState(JSON.parse(raw));
    } catch {
      return createInitialOnboardingProgress();
    }
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const setCurrentStep = useCallback((step: OnboardingStepId) => {
    setState((previous) => ({
      ...previous,
      currentStep: previous.legalAccepted || step === "legal" ? step : "legal",
    }));
  }, []);

  const markStepComplete = useCallback((step: OnboardingStepId) => {
    setState((previous) => {
      const alreadyDone = previous.completedSteps.includes(step);
      const completedSteps = alreadyDone
        ? previous.completedSteps
        : [...previous.completedSteps, step];

      const legalAccepted = step === "legal" ? true : previous.legalAccepted;
      const nextStep = resolveNextOnboardingStep(
        { ...previous, completedSteps, legalAccepted },
        step
      );

      return {
        ...previous,
        completedSteps,
        legalAccepted,
        currentStep: nextStep,
      };
    });
  }, []);

  const acceptLegal = useCallback(() => {
    setState((previous) => {
      const legalAlreadyDone = previous.completedSteps.includes("legal");
      const completedSteps = legalAlreadyDone
        ? previous.completedSteps
        : [...previous.completedSteps, "legal"];

      return {
        ...previous,
        legalAccepted: true,
        completedSteps,
        currentStep: resolveNextOnboardingStep(
          { ...previous, legalAccepted: true, completedSteps },
          "legal"
        ),
      };
    });
  }, []);

  const reset = useCallback(() => {
    setState(createInitialOnboardingProgress());
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      state,
      setCurrentStep,
      markStepComplete,
      acceptLegal,
      reset,
    }),
    [state, setCurrentStep, markStepComplete, acceptLegal, reset]
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboardingProgress(): OnboardingContextValue {
  const context = useContext(OnboardingContext);

  if (!context) {
    throw new Error("useOnboardingProgress must be used within OnboardingProgressProvider");
  }

  return context;
}
