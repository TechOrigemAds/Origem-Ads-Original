"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ProfitSimulator } from "@/components/dashboard/ProfitSimulator";

type SimulateProfitResponse = {
  ok?: boolean;
  error?: string;
  ad_id?: string;
  spend?: number;
  roas?: number;
  projected_profit?: number;
  expected_conversions?: number;
  cta_amount_brl?: number;
  ref_code?: string;
  whatsapp_url?: string;
};

type CopyStatus = "idle" | "copied" | "failed";

const DEFAULT_SPEND = 404;

function resolveAdId(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }

  return null;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    if (typeof document === "undefined") {
      return false;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export default function DashboardAdPage() {
  const params = useParams<{ adId?: string | string[] }>();
  const adId = useMemo(() => resolveAdId(params?.adId), [params]);

  const [spend, setSpend] = useState(DEFAULT_SPEND);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const [simulation, setSimulation] = useState<{
    roas: number;
    projectedProfit: number;
    expectedConversions: number;
    ctaAmountBrl: number;
    refCode: string;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    if (!adId) {
      return;
    }

    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch(
          `/api/simulate-profit?adId=${encodeURIComponent(adId)}&spend=${spend}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const payload = (await response.json().catch(() => null)) as SimulateProfitResponse | null;

        if (!response.ok) {
          setSimulation(null);
          setErrorMessage(payload?.error || "Falha ao simular lucro.");
          return;
        }

        const roas = Number(payload?.roas);
        const projectedProfit = Number(payload?.projected_profit);
        const expectedConversions = Number(payload?.expected_conversions);
        const ctaAmountBrl = Number(payload?.cta_amount_brl);
        const refCode = payload?.ref_code?.trim();
        const whatsappUrl = payload?.whatsapp_url?.trim();

        if (
          !Number.isFinite(roas) ||
          !Number.isFinite(projectedProfit) ||
          !Number.isFinite(expectedConversions) ||
          !Number.isFinite(ctaAmountBrl) ||
          !refCode ||
          !whatsappUrl
        ) {
          setSimulation(null);
          setErrorMessage("Resposta invalida de simulacao.");
          return;
        }

        setSimulation({
          roas,
          projectedProfit,
          expectedConversions,
          ctaAmountBrl,
          refCode,
          whatsappUrl,
        });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setSimulation(null);
        setErrorMessage("Falha ao simular lucro.");
      } finally {
        setLoading(false);
      }
    }, 120);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [adId, spend]);

  useEffect(() => {
    if (copyStatus === "idle") {
      return;
    }

    const timer = window.setTimeout(() => setCopyStatus("idle"), 2500);

    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const handleGenerateLink = useCallback(async () => {
    if (!simulation?.whatsappUrl) {
      setCopyStatus("failed");
      return;
    }

    const copied = await copyToClipboard(simulation.whatsappUrl);
    setCopyStatus(copied ? "copied" : "failed");
  }, [simulation]);

  if (!adId) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-8 md:px-8">
        <div className="mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">Anuncio invalido</h1>
          <p className="mt-2 text-slate-600">Nao foi possivel identificar o adId na rota.</p>
          <Link href="/dashboard" className="mt-4 inline-block text-sm font-semibold text-emerald-700">
            Voltar para dashboard
          </Link>
        </div>
      </main>
    );
  }

  const helperText = simulation
    ? `ref_code ${simulation.refCode}`
    : loading
      ? "Atualizando simulacao em tempo real..."
      : null;

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 md:px-8">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <p className="text-xs uppercase tracking-[0.1em] text-slate-500">Profit Simulator Live</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Dashboard / {adId}</h1>
          <p className="mt-2 text-sm text-slate-600">
            Arraste o slider para atualizar lucro projetado em tempo real e copiar o link WhatsApp com rastreio.
          </p>
        </section>

        <section className="w-full">
          <ProfitSimulator
            adId={adId}
            spend={spend}
            onSpendChange={setSpend}
            projectedProfit={simulation?.projectedProfit}
            expectedConversions={simulation?.expectedConversions}
            roas={simulation?.roas}
            ctaAmountBrl={simulation?.ctaAmountBrl ?? 58}
            loading={loading}
            helperText={helperText}
            onGenerateLink={handleGenerateLink}
          />
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm">
          {errorMessage ? <p className="text-sm text-red-600">{errorMessage}</p> : null}
          {!errorMessage && simulation ? (
            <div className="space-y-2 text-sm text-slate-700">
              <p>
                Link pronto com rastreio: <span className="font-semibold">[ref: {simulation.refCode}]</span>
              </p>
              <p className="break-all text-xs text-slate-500">{simulation.whatsappUrl}</p>
            </div>
          ) : null}

          {copyStatus === "copied" ? (
            <p className="mt-3 text-sm font-semibold text-emerald-700">Link WhatsApp copiado com sucesso.</p>
          ) : null}

          {copyStatus === "failed" ? (
            <p className="mt-3 text-sm font-semibold text-red-600">Nao foi possivel copiar o link.</p>
          ) : null}
        </section>

        <Link href="/dashboard" className="text-sm font-semibold text-emerald-700">
          Voltar para dashboard
        </Link>
      </div>
    </main>
  );
}
