"use client";

import { useFormStatus } from "react-dom";

type SetupSubmitButtonProps = {
  label: string;
  pendingLabel: string;
};

export function SetupSubmitButton({
  label,
  pendingLabel,
}: SetupSubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
