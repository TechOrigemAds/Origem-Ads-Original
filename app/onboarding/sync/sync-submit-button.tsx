"use client";

import { useFormStatus } from "react-dom";
import { useOnboardingProgress } from "@/lib/onboarding/state";

type SyncSubmitButtonProps = {
  label: string;
  pendingLabel: string;
};

export function SyncSubmitButton({
  label,
  pendingLabel,
}: SyncSubmitButtonProps) {
  const { pending } = useFormStatus();
  const { markStepComplete } = useOnboardingProgress();

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={() => markStepComplete("sync")}
      className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
