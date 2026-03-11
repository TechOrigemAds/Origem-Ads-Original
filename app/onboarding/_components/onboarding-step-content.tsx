"use client";

import { useRouter } from "next/navigation";
import { resolveNextOnboardingPath, type OnboardingStepId } from "@/lib/onboarding/flow";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";
import { useOnboardingProgress } from "@/lib/onboarding/state";

type OnboardingStepContentProps = {
  step: OnboardingStepId;
  body: string;
  legalAction?: boolean;
};

export function OnboardingStepContent({ step, body, legalAction = false }: OnboardingStepContentProps) {
  const router = useRouter();
  const { state, markStepComplete, acceptLegal } = useOnboardingProgress();

  function handleContinue() {
    if (legalAction) {
      acceptLegal();
      router.push(resolveNextOnboardingPath({ ...state, legalAccepted: true }, step));
      return;
    }

    markStepComplete(step);
    router.push(resolveNextOnboardingPath(state, step));
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">{body}</p>
      <p className="text-xs text-slate-400">
        {onboardingCopy.common.scaffoldHint}
      </p>
      <button
        type="button"
        onClick={handleContinue}
        className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white"
      >
        {onboardingCopy.common.continueButtonLabel}
      </button>
    </div>
  );
}
