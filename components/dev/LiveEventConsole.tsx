"use client";

import { useEffect, useMemo, useState } from "react";
import type { LiveEventItem } from "@/components/dev/types";

type LiveEventConsoleProps = {
  events: LiveEventItem[];
};

const levelStyles: Record<LiveEventItem["level"], string> = {
  info: "text-cyan-300",
  warn: "text-yellow-300",
  error: "text-red-300",
};

function nowIso() {
  return new Date().toISOString();
}

export default function LiveEventConsole({ events }: LiveEventConsoleProps) {
  const fallbackTemplates: Omit<LiveEventItem, "id" | "timestamp">[] = useMemo(
    () => [
      { type: "tracking_event", message: "session traced via /api/track", level: "info" },
      { type: "pixel_event", message: "pixel event normalized and queued", level: "info" },
      { type: "sale_webhook", message: "sale webhook processed with dedupe", level: "warn" },
      { type: "decision_engine", message: "decision pipeline refresh completed", level: "info" },
    ],
    []
  );

  const [stream, setStream] = useState<LiveEventItem[]>(
    events.length > 0
      ? events
      : fallbackTemplates.map((template, index) => ({
          id: `fallback-${index}`,
          timestamp: nowIso(),
          ...template,
        }))
  );

  useEffect(() => {
    let i = 0;

    const timer = setInterval(() => {
      setStream((previous) => {
        const template = fallbackTemplates[i % fallbackTemplates.length];
        i += 1;

        const next: LiveEventItem = {
          id: `rt-${Date.now()}-${i}`,
          timestamp: nowIso(),
          type: template.type,
          message: template.message,
          level: template.level,
        };

        return [next, ...previous].slice(0, 18);
      });
    }, 2800);

    return () => clearInterval(timer);
  }, [fallbackTemplates]);

  return (
    <section className="rounded-xl border border-cyan-400/25 bg-card/85 p-6 shadow-[0_0_28px_rgba(34,211,238,0.12)]">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">Live Event Stream</h2>
      <div className="mt-4 h-[340px] overflow-y-auto rounded-xl border border-slate-700/70 bg-slate-950/90 p-4 font-mono text-xs">
        <div className="space-y-2">
          {stream.map((event) => (
            <div key={event.id} className="grid grid-cols-[84px_120px_1fr] gap-3">
              <span className="text-slate-500">
                {new Date(event.timestamp).toLocaleTimeString("pt-BR", { hour12: false })}
              </span>
              <span className={levelStyles[event.level]}>{event.type}</span>
              <span className="text-slate-300">{event.message}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
