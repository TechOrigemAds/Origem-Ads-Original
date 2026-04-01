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

    if (!window.confirm(`Reprocessar atribuição do tenant e conferir o order_id ${row.orderId}?`)) {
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
        [row.attributionId]: `${payload.status ?? "no-op"} | inserted=${payload.inserted ?? 0} skipped=${payload.skipped ?? 0}${payload.reason ? ` | ${payload.reason}` : ""}`,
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
    const noteRaw = window.prompt(
      "Nota opcional curta (historical debt):",
      row.acknowledgmentNote ?? ""
    );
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
    <section className="control-room-card-soft rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--oa-text-secondary)]">
          Broken Attributions
        </h2>
        <p className="text-xs text-[var(--oa-text-muted)]">
          snapshot: {new Date(generatedAt).toLocaleString("pt-BR", { hour12: false })} · rows: {visibleRows.length}/{rows.length}
        </p>
      </div>
      <label className="mt-3 inline-flex items-center gap-2 text-xs text-[var(--oa-text-secondary)]">
        <input
          type="checkbox"
          checked={hideAcknowledged}
          onChange={(event) => setHideAcknowledged(event.target.checked)}
          className="h-4 w-4 rounded border-[var(--oa-card-border)] bg-[color:var(--oa-card-inner)]"
        />
        Hide acknowledged historical debt
      </label>

      <div className="mt-4 space-y-3">
        {visibleRows.length === 0 ? (
          <div className="rounded-xl border border-[color:var(--oa-green)]/30 bg-[var(--oa-green-soft)] px-4 py-3 text-sm text-[var(--oa-text-primary)]">
            Nenhuma linha quebrada encontrada.
          </div>
        ) : (
          visibleRows.map((row) => (
            <article
              key={row.attributionId}
              className="rounded-xl border border-[var(--oa-card-border)] bg-[color:var(--oa-card-inner)]/70 p-3 text-xs sm:p-4"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.12em] ${
                    row.isAcknowledgedHistoricalDebt
                      ? "control-room-status-chip control-room-status-warning"
                      : "control-room-status-chip control-room-status-critical"
                  }`}
                >
                  {row.isAcknowledgedHistoricalDebt
                    ? "acknowledged historical debt"
                    : "active incident"}
                </span>
              </div>

              <div className="grid gap-1 text-[var(--oa-text-primary)]">
                <p className="break-all"><span className="text-[var(--oa-text-muted)]">attribution_id:</span> {row.attributionId}</p>
                <p className="break-all"><span className="text-[var(--oa-text-muted)]">tenant_id:</span> {row.tenantId}</p>
                <p className="break-all"><span className="text-[var(--oa-text-muted)]">order_id:</span> {row.orderId ?? "-"}</p>
                <p><span className="text-[var(--oa-text-muted)]">cause:</span> {row.cause}</p>
                <p><span className="text-[var(--oa-text-muted)]">created_at:</span> {new Date(row.createdAt).toLocaleString("pt-BR", { hour12: false })}</p>
                {row.acknowledgedAt ? <p><span className="text-[var(--oa-text-muted)]">acknowledged_at:</span> {new Date(row.acknowledgedAt).toLocaleString("pt-BR", { hour12: false })}</p> : null}
                {row.acknowledgedBy ? <p><span className="text-[var(--oa-text-muted)]">acknowledged_by:</span> {row.acknowledgedBy}</p> : null}
                {row.acknowledgmentNote ? <p><span className="text-[var(--oa-text-muted)]">note:</span> {row.acknowledgmentNote}</p> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runRerun(row)}
                  disabled={busyId === row.attributionId}
                  className="control-room-button-secondary rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] disabled:opacity-60"
                >
                  Re-run tenant attribution
                </button>
                <button
                  type="button"
                  onClick={() => acknowledge(row)}
                  disabled={busyId === row.attributionId}
                  className="control-room-button-danger rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] disabled:opacity-60"
                >
                  Acknowledge debt
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const payload = buildDebugContext(row, canonicalGate);
                    await navigator.clipboard.writeText(payload);
                    setCopiedId(row.attributionId);
                  }}
                  className="control-room-button-secondary rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em]"
                >
                  Copy debug context
                </button>
                {copiedId === row.attributionId ? <span className="text-[11px] text-[var(--oa-primary-light)]">Copiado</span> : null}
                {feedbackById[row.attributionId] ? <span className="text-[11px] text-[var(--oa-text-secondary)]">{feedbackById[row.attributionId]}</span> : null}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
