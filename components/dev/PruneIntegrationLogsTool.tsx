"use client";

import { useMemo, useState } from "react";
import type { IntegrationLogsPrunePreview, IntegrationLogsPruneResult } from "@/components/dev/types";

type ApiSuccessPreview = {
  status: "preview_ready";
} & IntegrationLogsPrunePreview;

type ApiSuccessPrune = {
  status: "pruned" | "no-op";
} & IntegrationLogsPruneResult;

type ApiError = {
  error?: string;
};

const DEFAULT_DAYS = "30";

function extractError(payload: ApiSuccessPreview | ApiSuccessPrune | ApiError): string {
  return "error" in payload && typeof payload.error === "string"
    ? payload.error
    : "erro desconhecido";
}

export default function PruneIntegrationLogsTool() {
  const [olderThanDays, setOlderThanDays] = useState(DEFAULT_DAYS);
  const [preview, setPreview] = useState<IntegrationLogsPrunePreview | null>(null);
  const [pruneResult, setPruneResult] = useState<IntegrationLogsPruneResult | null>(null);
  const [statusText, setStatusText] = useState<string>("Aguardando preview.");
  const [busy, setBusy] = useState<"preview" | "prune" | null>(null);

  const parsedOlderThanDays = useMemo(() => Number(olderThanDays), [olderThanDays]);
  const canPrune =
    preview !== null &&
    Number.isFinite(parsedOlderThanDays) &&
    parsedOlderThanDays === preview.olderThanDays &&
    preview.candidateCount > 0;

  async function runPreview() {
    setBusy("preview");
    setPruneResult(null);
    setStatusText("Carregando preview...");

    try {
      const response = await fetch("/api/control-room/integration-logs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          olderThanDays: parsedOlderThanDays,
        }),
      });

      const payload = (await response.json()) as ApiSuccessPreview | ApiError;
      if (!response.ok || !("candidateCount" in payload)) {
        setPreview(null);
        setStatusText(`Erro no preview: ${extractError(payload)}`);
        return;
      }

      setPreview(payload);
      setStatusText("Preview pronto.");
    } catch (error) {
      setPreview(null);
      setStatusText(`Erro no preview: ${error instanceof Error ? error.message : "erro desconhecido"}`);
    } finally {
      setBusy(null);
    }
  }

  async function runPrune() {
    if (!canPrune || !preview) {
      return;
    }

    if (
      !window.confirm(
        `Prune de ${preview.candidateCount} logs mais antigos que ${preview.olderThanDays} dias. Confirmar?`
      )
    ) {
      return;
    }

    setBusy("prune");
    setStatusText("Executando prune...");

    try {
      const response = await fetch("/api/control-room/integration-logs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "prune",
          olderThanDays: preview.olderThanDays,
        }),
      });

      const payload = (await response.json()) as ApiSuccessPrune | ApiError;
      if (!response.ok || !("deletedCount" in payload)) {
        setStatusText(`Erro no prune: ${extractError(payload)}`);
        return;
      }

      setPruneResult(payload);
      setStatusText(payload.deletedCount > 0 ? "Prune executado." : "Prune sem candidatos (no-op).");
    } catch (error) {
      setStatusText(`Erro no prune: ${error instanceof Error ? error.message : "erro desconhecido"}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
        Prune Old Integration Logs
      </h2>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1">
          <span className="mb-1.5 block text-[11px] uppercase tracking-[0.1em] text-slate-400">
            olderThanDays (min 7)
          </span>
          <input
            type="number"
            min={7}
            max={3650}
            value={olderThanDays}
            onChange={(event) => setOlderThanDays(event.target.value)}
            className="w-full rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none"
          />
        </label>
        <button
          type="button"
          onClick={runPreview}
          disabled={busy !== null}
          className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-xs font-medium uppercase tracking-[0.12em] text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-60"
        >
          Preview
        </button>
        <button
          type="button"
          onClick={runPrune}
          disabled={!canPrune || busy !== null}
          className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs font-medium uppercase tracking-[0.12em] text-amber-200 hover:bg-amber-500/20 disabled:opacity-60"
        >
          Prune
        </button>
      </div>

      <p className="mt-3 text-xs text-slate-300">{statusText}</p>

      {preview ? (
        <div className="mt-3 rounded-lg border border-slate-700/70 bg-slate-900/70 p-3 text-xs text-slate-200">
          <p>candidateCount: {preview.candidateCount}</p>
          <p>oldestCandidateAt: {preview.oldestCandidateAt ?? "-"}</p>
          <p>newestCandidateAt: {preview.newestCandidateAt ?? "-"}</p>
          <p>
            breakdown: info={preview.breakdown.info} warn={preview.breakdown.warn} error=
            {preview.breakdown.error} other={preview.breakdown.other}
          </p>
        </div>
      ) : null}

      {pruneResult ? (
        <div className="mt-3 rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-3 text-xs text-emerald-100">
          <p>deletedCount: {pruneResult.deletedCount}</p>
          <p>oldestDeletedAt: {pruneResult.oldestDeletedAt ?? "-"}</p>
          <p>newestDeletedAt: {pruneResult.newestDeletedAt ?? "-"}</p>
          <p>olderThanDays: {pruneResult.olderThanDays}</p>
        </div>
      ) : null}
    </section>
  );
}
