"use client";

import { useState } from "react";
import type { SmokeTrackingState } from "@/components/dev/types";

type SmokeTrackingToolProps = {
  data: SmokeTrackingState;
};

function statusClassName(status: SmokeTrackingState["status"]): string {
  if (status === "CRITICAL") return "border-red-400/40 bg-red-500/10 text-red-200";
  if (status === "WARNING") return "border-amber-400/40 bg-amber-500/10 text-amber-200";
  return "border-emerald-400/40 bg-emerald-500/10 text-emerald-200";
}

export default function SmokeTrackingTool({ data }: SmokeTrackingToolProps) {
  const [running, setRunning] = useState(false);

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">
          Run Smoke Tracking
        </h2>
        <span className={`rounded-full border px-2.5 py-1 text-xs uppercase ${statusClassName(data.status)}`}>
          {data.status}
        </span>
      </div>

      <div className="mt-4 space-y-3 text-xs text-slate-300">
        <p>
          tracking_sessions: {data.trackingSessions24h} | click_events: {data.clickEvents24h} | orders:{" "}
          {data.orders24h} | attribution: {data.attribution24h}
        </p>
        <p className="text-slate-400">
          estado atual em {new Date(data.checkedAt).toLocaleString("pt-BR", { hour12: false })}
        </p>

        <button
          type="button"
          onClick={() => {
            setRunning(true);
            window.location.reload();
          }}
          className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20"
          disabled={running}
        >
          {running ? "Executando..." : "Run Smoke Tracking"}
        </button>
      </div>
    </section>
  );
}

