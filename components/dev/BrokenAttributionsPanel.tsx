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
    `canonical_gate: status=${canonicalGate.status}, canonical=${canonicalGate.canonicalCount}, fallback=${canonicalGate.fallbackCount}, missing=${canonicalGate.missingCount}`,
  ].join("\n");
}

export default function BrokenAttributionsPanel({
  rows,
  generatedAt,
  canonicalGate,
}: BrokenAttributionsPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
          Show Broken Attributions
        </h2>
        <p className="text-xs text-slate-400">
          snapshot: {new Date(generatedAt).toLocaleString("pt-BR", { hour12: false })} | rows: {rows.length}
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {rows.length === 0 ? (
          <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            Nenhuma linha quebrada encontrada.
          </div>
        ) : (
          rows.map((row) => (
            <article
              key={row.attributionId}
              className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-3 text-xs sm:p-4"
            >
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
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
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
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

