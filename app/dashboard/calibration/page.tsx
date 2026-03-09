"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type Channel = "meta_ads" | "google_ads";

type CalibrationLatestResponse = {
  ok?: boolean;
  empty?: boolean;
  error?: string;
  channel?: Channel;
  lift?: number;
  p_value?: number | null;
  test_conversions?: number | null;
  control_conversions?: number | null;
  recommendation?: string;
  confidence?: string;
};

type CalibrationData = {
  lift: number;
  pValue: number;
  testConversions: number;
  controlConversions: number;
  recommendation: string;
  confidence: string;
};

function asChannel(value: unknown): Channel | null {
  if (value === "meta_ads" || value === "google_ads") {
    return value;
  }

  return null;
}

function asFiniteNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getChannelLabel(channel: Channel): string {
  return channel === "google_ads" ? "Google" : "Meta";
}

function getChannelTitle(channel: Channel): string {
  return channel === "google_ads" ? "Google Ads" : "Meta Ads";
}

function getLiftColorClass(liftPercent: number): string {
  if (liftPercent > 10) {
    return "text-emerald-600";
  }

  if (liftPercent >= 0) {
    return "text-amber-500";
  }

  return "text-red-600";
}

function getStars(pValue: number): string {
  if (pValue < 0.05) {
    return "⭐⭐⭐";
  }

  if (pValue < 0.1) {
    return "⭐⭐";
  }

  return "";
}

function formatSignedPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;

  if (rounded > 0) {
    return `+${rounded}%`;
  }

  if (rounded < 0) {
    return `${rounded}%`;
  }

  return "0%";
}

export default function CalibrationDashboardPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [channel, setChannel] = useState<Channel>("meta_ads");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [data, setData] = useState<CalibrationData | null>(null);

  const loadLatest = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setData(null);
        setErrorMessage("Sessao expirada. Faca login novamente.");
        return;
      }

      const response = await fetch(`/api/calibration/latest?channel=${channel}`, {
        method: "GET",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = (await response.json().catch(() => null)) as CalibrationLatestResponse | null;

      if (!response.ok) {
        setData(null);
        setErrorMessage(payload?.error || "Erro no calculo causal");
        return;
      }

      if (payload?.empty) {
        setData(null);
        return;
      }

      const payloadChannel = asChannel(payload?.channel) ?? channel;
      const lift = asFiniteNumber(payload?.lift);
      const pValue = asFiniteNumber(payload?.p_value);
      const testConversions = asFiniteNumber(payload?.test_conversions) ?? 0;
      const controlConversions = asFiniteNumber(payload?.control_conversions) ?? 0;

      if (lift === null || pValue === null) {
        setData(null);
        return;
      }

      setData({
        lift,
        pValue,
        testConversions,
        controlConversions,
        recommendation: payload?.recommendation || `Manter budget ${getChannelLabel(payloadChannel)}`,
        confidence: payload?.confidence || "N/A",
      });
    } catch {
      setData(null);
      setErrorMessage("Erro no calculo causal");
    } finally {
      setLoading(false);
    }
  }, [channel, supabase]);

  const generateReport = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setErrorMessage("Sessao expirada. Faca login novamente.");
        return;
      }

      const response = await fetch("/api/calibration/generate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          channel,
          holdout_pct: 0.1,
        }),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setErrorMessage(payload?.error || "Erro no calculo causal");
        return;
      }

      await loadLatest();
    } catch {
      setErrorMessage("Erro no calculo causal");
    } finally {
      setSubmitting(false);
    }
  }, [channel, loadLatest, supabase]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  const liftPercent = data ? data.lift * 100 : 0;
  const liftClass = getLiftColorClass(liftPercent);
  const stars = data ? getStars(data.pValue) : "";
  const channelLabel = getChannelLabel(channel);

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900 md:px-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-6 text-3xl font-bold">Lift Causal - {getChannelTitle(channel)}</h1>
        <div className="mb-6 inline-flex rounded-xl bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setChannel("meta_ads")}
            disabled={submitting}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              channel === "meta_ads"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            } disabled:cursor-not-allowed disabled:opacity-70`}
          >
            Meta
          </button>
          <button
            type="button"
            onClick={() => setChannel("google_ads")}
            disabled={submitting}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              channel === "google_ads"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            } disabled:cursor-not-allowed disabled:opacity-70`}
          >
            Google
          </button>
        </div>
        <p className="mb-12 text-gray-600">
          Ultimos 30 dias {data ? `(p=${data.pValue.toFixed(3)})` : ""}
        </p>

        {loading ? (
          <section>
            <p className="mb-4 text-sm text-slate-500">Carregando dados {channelLabel}...</p>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-lg bg-white p-6 shadow-md">
                <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                <div className="mt-6 h-12 w-36 animate-pulse rounded bg-slate-200" />
                <div className="mt-4 h-4 w-20 animate-pulse rounded bg-slate-200" />
              </div>
            ))}
            </div>
          </section>
        ) : null}

        {!loading && errorMessage ? (
          <section className="rounded-lg bg-white p-8 text-center shadow-md">
            <p className="text-xl font-semibold text-red-600">Erro no calculo causal</p>
            <p className="mt-2 text-sm text-slate-600">{errorMessage}</p>
            <button
              type="button"
              onClick={loadLatest}
              className="mt-6 rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Tentar agora
            </button>
          </section>
        ) : null}

        {!loading && !errorMessage && !data ? (
          <section className="rounded-lg bg-white p-8 text-center shadow-md">
            <p className="text-xl font-semibold">Execute primeiro relatorio</p>
            <p className="mt-2 text-sm text-slate-600">
              Gere o primeiro calculo causal para visualizar o lift incremental da {channelLabel}.
            </p>
          </section>
        ) : null}

        {!loading && !errorMessage && data ? (
          <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <article className="rounded-lg bg-white p-6 shadow-md">
              <p className="text-xs uppercase tracking-[0.08em] text-slate-500">Lift Real</p>
              <p className={`mt-4 text-6xl font-extrabold ${liftClass}`}>{formatSignedPercent(liftPercent)}</p>
              {stars ? <p className="mt-2 text-3xl leading-none">{stars}</p> : null}
              <p className="mt-4 text-sm text-slate-500">p={data.pValue.toFixed(3)}</p>
            </article>

            <article className="rounded-lg bg-white p-6 shadow-md">
              <p className="text-xs uppercase tracking-[0.08em] text-slate-500">Conversoes</p>
              <p className="mt-4 text-3xl font-extrabold text-slate-900">
                Teste: {Math.round(data.testConversions)} vendas
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                Controle: {Math.round(data.controlConversions)} vendas
              </p>
              <p className="mt-4 text-sm font-semibold text-slate-600">
                {formatSignedPercent(liftPercent)} incremental
              </p>
            </article>

            <article className="rounded-lg bg-white p-6 shadow-md">
              <p className="text-xs uppercase tracking-[0.08em] text-slate-500">Recomendacao</p>
              <p className="mt-4 text-3xl font-extrabold text-slate-900">Acao: {data.recommendation}</p>
              <p className="mt-6 text-sm text-slate-500">Confianca</p>
              <p className="text-4xl font-extrabold text-slate-900">{data.confidence}</p>
            </article>
          </section>
        ) : null}

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={generateReport}
            disabled={submitting}
            className="rounded-xl bg-slate-900 px-8 py-4 text-lg font-semibold text-white shadow-md transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-500"
          >
            {submitting
              ? `Gerando relatorio ${channelLabel}...`
              : `Gerar novo relatorio ${channelLabel}`}
          </button>
        </div>
      </div>
    </main>
  );
}
