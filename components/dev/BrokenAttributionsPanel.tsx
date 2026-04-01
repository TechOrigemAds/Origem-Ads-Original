"use client";

import { useState } from "react";
import type { BrokenAttributionItem, CanonicalGateData } from "@/components/dev/types";

type BrokenAttributionsPanelProps = {
  rows: BrokenAttributionItem[];
  generatedAt: string;
  canonicalGate: CanonicalGateData;
};

export function buildDebugContext(
  row: BrokenAttributionItem,
  canonicalGate: CanonicalGateData
): string {
  return [
    "Debug Context",
    `attribution_id: ${row.attributionId}`,
    `tenant_id: ${row.tenantId}`,
    `order_id: ${row.orderId ?? "-"}`,
    `cause: ${row.cause}`,
    `created_at: ${row.createdAt}`,
    `incident_state: ${
      row.isAcknowledgedHistoricalDebt ? "acknowledged_historical_debt" : "active_incident"
    }`,
    `acknowledged_at: ${row.acknowledgedAt ?? "-"}`,
    `acknowledged_by: ${row.acknowledgedBy ?? "-"}`,
    `ack_note: ${row.acknowledgmentNote ?? "-"}`,
    `canonical_gate: status=${canonicalGate.status}, canonical=${canonicalGate.canonicalCount}, fallback=${canonicalGate.fallbackCount}, missing=${canonicalGate.missingCount}`,
  ].join("\n");
}

export default function BrokenAttributionsPanel({
  rows,
  generatedAt,
  canonicalGate,
}: BrokenAttributionsPanelProps) {
  const [hideAcknowledged, setHideAcknowledged] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedbackById, setFeedbackById] = useState<Record<string, string>>({});
  const visibleRows = hideAcknowledged
    ? rows.filter((row) => !row.isAcknowledgedHistoricalDebt)
    : rows;

  async function runRerun(row: BrokenAttributionItem) {
    if (!row.orderId) {
      setFeedbackById((prev) => ({ ...prev, [row.attributionId]: "no-op: order_id ausente" }));
      return;
    }

    if (!window.confirm(`Reprocessar atribuição para order_id ${row.orderId}?`)) {
      return;
    }

    setBusyId(row.attributionId);

    try {
      const response = await fetch("/api/control-room/broken-attributions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "rerun",
          tenantId: row.tenantId,
          orderId: row.orderId,
        }),
      });

      const payload = (await response.json()) as {
        status?: string;
        inserted?: number;
        skipped?: number;
        reason?: string;
        error?: string;
      };

      if (!response.ok) {
        setFeedbackById((prev) => ({
          ...prev,
          [row.attributionId]: `failed: ${payload.error ?? "erro desconhecido"}`,
        }));
        return;
      }

      setFeedbackById((prev) => ({
        ...prev,
        [row.attributionId]: `${payload.status ?? "no-op"} | inserted=${payload.inserted ?? 0} skipped=${
          payload.skipped ?? 0
        }${payload.reason ? ` | ${payload.reason}` : ""}`,
      }));
    } catch (error) {
      setFeedbackById((prev) => ({
        ...prev,
        [row.attributionId]: `failed: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function acknowledge(row: BrokenAttributionItem) {
    const noteRaw = window.prompt("Nota opcional curta (historical debt):", row.acknowledgmentNote ?? "");
    if (noteRaw === null) {
      return;
    }

    if (!window.confirm(`Confirmar acknowledge histórico para ${row.attributionId}?`)) {
      return;
    }

    setBusyId(row.attributionId);

    try {
      const response = await fetch("/api/control-room/broken-attributions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "acknowledge",
          tenantId: row.tenantId,
          attributionId: row.attributionId,
          note: noteRaw.trim(),
        }),
      });

      const payload = (await response.json()) as { status?: string; error?: string };

      if (!response.ok) {
        setFeedbackById((prev) => ({
          ...prev,
          [row.attributionId]: `failed: ${payload.error ?? "erro desconhecido"}`,
        }));
        return;
      }

      setFeedbackById((prev) => ({
        ...prev,
        [row.attributionId]: payload.status ?? "acknowledged",
      }));
    } catch (error) {
      setFeedbackById((prev) => ({
        ...prev,
        [row.attributionId]: `failed: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
          Show Broken Attributions
        </h2>
        <p className="text-xs text-slate-400">
          snapshot: {new Date(generatedAt).toLocaleString("pt-BR", { hour12: false })} | rows:{" "}
          {visibleRows.length}/{rows.length}
        </p>
      </div>
      <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-300">
        <input
          type="checkbox"
          checked={hideAcknowledged}
          onChange={(event) => setHideAcknowledged(event.target.checked)}
          className="h-4 w-4 rounded border-slate-600 bg-slate-900"
        />
        Hide acknowledged historical debt
      </label>

      <div className="mt-4 space-y-3">
        {visibleRows.length === 0 ? (
          <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            Nenhuma linha quebrada encontrada.
          </div>
        ) : (
          visibleRows.map((row) => (
            <article
              key={row.attributionId}
              className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-3 text-xs sm:p-4"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.12em] ${
                    row.isAcknowledgedHistoricalDebt
                      ? "border-amber-400/40 bg-amber-500/10 text-amber-200"
                      : "border-red-400/40 bg-red-500/10 text-red-200"
                  }`}
                >
                  {row.isAcknowledgedHistoricalDebt
                    ? "acknowledged historical debt"
                    : "active incident"}
                </span>
              </div>

              <div className="grid gap-1 text-slate-200">
                <p className="break-all">
                  <span className="text-slate-400">attribution_id:</span> {row.attributionId}
                </p>
                <p className="break-all">
                  <span className="text-slate-400">tenant_id:</span> {row.tenantId}
                </p>
                <p className="break-all">
                  <span className="text-slate-400">order_id:</span> {row.orderId ?? "-"}
                </p>
                <p>
                  <span className="text-slate-400">cause:</span> {row.cause}
                </p>
                <p>
                  <span className="text-slate-400">created_at:</span>{" "}
                  {new Date(row.createdAt).toLocaleString("pt-BR", { hour12: false })}
                </p>
                {row.acknowledgedAt ? (
                  <p>
                    <span className="text-slate-400">acknowledged_at:</span>{" "}
                    {new Date(row.acknowledgedAt).toLocaleString("pt-BR", { hour12: false })}
                  </p>
                ) : null}
                {row.acknowledgedBy ? (
                  <p>
                    <span className="text-slate-400">acknowledged_by:</span> {row.acknowledgedBy}
                  </p>
                ) : null}
                {row.acknowledgmentNote ? (
                  <p>
                    <span className="text-slate-400">note:</span> {row.acknowledgmentNote}
                  </p>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runRerun(row)}
                  disabled={busyId === row.attributionId}
                  className="rounded-md border border-indigo-400/35 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-60"
                >
                  Re-run Attribution for Order
                </button>
                <button
                  type="button"
                  onClick={() => acknowledge(row)}
                  disabled={busyId === row.attributionId}
                  className="rounded-md border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-amber-200 hover:bg-amber-500/20 disabled:opacity-60"
                >
                  Acknowledge Historical Debt
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const payload = buildDebugContext(row, canonicalGate);
                    await navigator.clipboard.writeText(payload);
                    setCopiedId(row.attributionId);
                  }}
                  className="rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-cyan-200 hover:bg-cyan-500/20"
                >
                  Copy Debug Context
                </button>
                {copiedId === row.attributionId ? (
                  <span className="text-[11px] text-emerald-300">Copiado</span>
                ) : null}
                {feedbackById[row.attributionId] ? (
                  <span className="text-[11px] text-slate-300">{feedbackById[row.attributionId]}</span>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
