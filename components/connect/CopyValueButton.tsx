"use client";

import { useState } from "react";

type CopyValueButtonProps = {
  value: string;
  disabled?: boolean;
};

export default function CopyValueButton({
  value,
  disabled = false,
}: CopyValueButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (disabled || !value) {
      return;
    }

    await navigator.clipboard.writeText(value);
    setCopied(true);

    window.setTimeout(() => {
      setCopied(false);
    }, 1600);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      className="shrink-0 rounded-full border border-[#514532]/70 bg-[#1C1B1B]/80 px-3 py-1 text-xs font-semibold text-[#D5C4AB] transition-colors hover:border-[#FFB800]/35 hover:bg-[#23211F] hover:text-[#E5E2E1] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

