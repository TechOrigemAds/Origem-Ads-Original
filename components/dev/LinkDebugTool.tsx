"use client";

import { useMemo, useState } from "react";
import type { LinkDebugSnapshot } from "@/components/dev/types";

type LinkDebugToolProps = {
  data: LinkDebugSnapshot;
};

function includesValue(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

export default function LinkDebugTool({ data }: LinkDebugToolProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim();

    if (!normalized) {
      return data.rows.slice(0, 20);
    }

    return data.rows.filter((row) => {
      return (
        includesValue(row.primary, normalized) ||
        includesValue(row.secondary, normalized) ||
        includesValue(row.source, normalized)
      );
    });
  }, [data.rows, query]);

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
        Debug by Link / Tracking ID
      </h2>

      <div className="mt-4 space-y-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="slug, tracking_id, ref_code, order_id"
          className="w-full rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500"
        />

        <p className="text-xs text-slate-400">
          snapshot: {new Date(data.generatedAt).toLocaleString("pt-BR", { hour12: false })} | matches:{" "}
          {filtered.length}
        </p>

        <div className="max-h-[260px] space-y-2 overflow-y-auto rounded-lg border border-slate-700/70 bg-slate-950/80 p-3 font-mono text-xs">
          {filtered.length === 0 ? (
            <p className="text-slate-500">Nenhum registro encontrado para o filtro.</p>
          ) : (
            filtered.slice(0, 24).map((row, index) => (
              <div key={`${row.source}-${row.primary}-${index}`} className="rounded border border-slate-800/90 px-2 py-1.5">
                <p className="text-cyan-300">{row.source}</p>
                <p className="text-slate-200">{row.primary}</p>
                <p className="text-slate-400">{row.secondary}</p>
                <p className="text-slate-500">
                  {new Date(row.timestamp).toLocaleString("pt-BR", { hour12: false })}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

