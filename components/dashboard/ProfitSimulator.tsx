"use client";

import { useMemo, useState, type ChangeEvent } from "react";

type ProfitSimulatorProps = {
  adId: string;
  spend?: number;
  projectedProfit?: number;
  expectedConversions?: number;
  roas?: number;
  ctaAmountBrl?: number;
  loading?: boolean;
  helperText?: string | null;
  onSpendChange?: (value: number) => void;
  onGenerateLink?: (input: {
    adId: string;
    spend: number;
    projectedProfit: number;
    expectedConversions: number;
  }) => void | Promise<void>;
};

const DEFAULT_SPEND = 404;
const ROAS = 3.2;
const CPA = 20;

export function ProfitSimulator({
  adId,
  spend,
  projectedProfit,
  expectedConversions,
  roas,
  ctaAmountBrl = 58,
  loading = false,
  helperText,
  onSpendChange,
  onGenerateLink,
}: ProfitSimulatorProps) {
  const [localSpend, setLocalSpend] = useState<number>(DEFAULT_SPEND);
  const effectiveSpend = spend ?? localSpend;

  const computedProjectedProfit = useMemo(
    () => Math.round(effectiveSpend * (ROAS - 1)),
    [effectiveSpend]
  );
  const computedExpectedConversions = useMemo(
    () => Math.round(effectiveSpend / CPA),
    [effectiveSpend]
  );

  const effectiveProjectedProfit = projectedProfit ?? computedProjectedProfit;
  const effectiveExpectedConversions = expectedConversions ?? computedExpectedConversions;
  const effectiveRoas = roas ?? ROAS;

  function handleSliderChange(event: ChangeEvent<HTMLInputElement>) {
    const nextValue = Number(event.target.value);

    if (onSpendChange) {
      onSpendChange(nextValue);
      return;
    }

    setLocalSpend(nextValue);
  }

  function handleGenerateClick() {
    onGenerateLink?.({
      adId,
      spend: effectiveSpend,
      projectedProfit: effectiveProjectedProfit,
      expectedConversions: effectiveExpectedConversions,
    });
  }

  return (
    <div className="rounded-xl bg-gradient-to-r from-indigo-900 to-blue-900 p-6 shadow-lg">
      <label
        htmlFor={`profit-simulator-${adId}`}
        className="text-sm font-medium text-blue-100"
      >
        Investimento Instagram (7 dias)
      </label>

      <div className="mt-2 flex items-center justify-between text-xs text-blue-200">
        <span>R$ 0</span>
        <span>R$ 5.000</span>
      </div>

      <input
        id={`profit-simulator-${adId}`}
        type="range"
        min={0}
        max={5000}
        step={50}
        value={effectiveSpend}
        onChange={handleSliderChange}
        className="mt-2 w-full accent-emerald-500"
      />

      <p className="mt-2 text-sm text-blue-100">
        Investimento atual: R$ {effectiveSpend.toLocaleString("pt-BR")}
      </p>

      <div className="mt-4 text-3xl font-bold text-emerald-400">
        +R$ {effectiveProjectedProfit.toLocaleString("pt-BR")} lucro
      </div>

      <div className="text-sm opacity-80">
        {effectiveExpectedConversions} convs esperadas | ROAS {effectiveRoas.toFixed(1)}x
      </div>

      {helperText ? <p className="mt-2 text-xs text-blue-200">{helperText}</p> : null}

      <button
        type="button"
        onClick={handleGenerateClick}
        className="mt-4 w-full rounded-md bg-emerald-500 px-4 py-2 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
        disabled={loading}
      >
        {loading ? "Atualizando simulacao..." : `Gerar Link WhatsApp R$${ctaAmountBrl}`}
      </button>
    </div>
  );
}
