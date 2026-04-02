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
    <section className="control-room-card-soft rounded-2xl p-5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--oa-text-secondary)]">
        Prune Integration Logs
      </h2>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1">
          <span className="mb-1.5 block text-[11px] uppercase tracking-[0.1em] text-[var(--oa-text-muted)]">
            olderThanDays (min 7)
          </span>
          <input
            type="number"
            min={7}
            max={3650}
            value={olderThanDays}
            onChange={(event) => setOlderThanDays(event.target.value)}
            className="control-room-input w-full rounded-xl px-3 py-2 text-sm outline-none"
          />
        </label>
        <button
          type="button"
          onClick={runPreview}
          disabled={busy !== null}
          className="control-room-button-secondary rounded-xl px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-60"
        >
          Preview
        </button>
        <button
          type="button"
          onClick={runPrune}
          disabled={!canPrune || busy !== null}
          className="control-room-button-danger rounded-xl px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-60"
        >
          Prune
        </button>
      </div>

      <p className="mt-3 text-xs text-[var(--oa-text-secondary)]">{statusText}</p>

      {preview ? (
        <div className="mt-3 rounded-xl border border-[var(--oa-card-border)] bg-[color:var(--oa-card-inner)]/70 p-3 text-xs text-[var(--oa-text-secondary)]">
          <p>candidateCount: {preview.candidateCount}</p>
          <p>oldestCandidateAt: {preview.oldestCandidateAt ?? "-"}</p>
          <p>newestCandidateAt: {preview.newestCandidateAt ?? "-"}</p>
          <p>
            breakdown: info={preview.breakdown.info} warn={preview.breakdown.warn} error={preview.breakdown.error} other={preview.breakdown.other}
          </p>
        </div>
      ) : null}

      {pruneResult ? (
        <div className="mt-3 rounded-xl border border-[color:var(--oa-green)]/30 bg-[var(--oa-green-soft)] p-3 text-xs text-[var(--oa-text-primary)]">
          <p>deletedCount: {pruneResult.deletedCount}</p>
          <p>oldestDeletedAt: {pruneResult.oldestDeletedAt ?? "-"}</p>
          <p>newestDeletedAt: {pruneResult.newestDeletedAt ?? "-"}</p>
          <p>olderThanDays: {pruneResult.olderThanDays}</p>
        </div>
      ) : null}
    </section>
  );
}
