"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { SmokeTrackingRunResult, SmokeTrackingState } from "@/components/dev/types";

type SmokeTrackingToolProps = {
  data: SmokeTrackingState;
};

type ApiSuccess = {
  status: "ok";
  run: SmokeTrackingRunResult;
};

type ApiFailure = {
  error?: string;
  run?: SmokeTrackingRunResult;
};

function statusClassName(
  status: SmokeTrackingState["status"] | SmokeTrackingRunResult["status"]
): string {
  if (status === "CRITICAL") return "control-room-status-chip control-room-status-critical";
  if (status === "WARNING") return "control-room-status-chip control-room-status-warning";
  return "control-room-status-chip control-room-status-pass";
}

export default function SmokeTrackingTool({ data }: SmokeTrackingToolProps) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<SmokeTrackingRunResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passedChecks = useMemo(
    () => runResult?.checks.filter((check) => check.ok).length ?? 0,
    [runResult]
  );

  const failedChecks = useMemo(
    () => runResult?.checks.filter((check) => !check.ok) ?? [],
    [runResult]
  );

  async function handleRun() {
    setRunning(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/control-room/smoke-tracking", {
        method: "POST",
        headers: { "content-type": "application/json" },
      });

      const payload = (await response.json()) as ApiSuccess | ApiFailure;

      if (!response.ok || !("run" in payload) || !payload.run) {
        setRunResult(payload.run ?? null);
        setErrorMessage(payload.error ?? "Falha ao executar o smoke tracking.");
        return;
      }

      setRunResult(payload.run);
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Falha ao executar o smoke tracking."
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="control-room-card-soft rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--oa-text-secondary)]">
            Smoke Tracking
          </h2>
          <p className="mt-1 text-xs text-[var(--oa-text-muted)]">
            Executa a trilha crítica real do tracking spine direto pela Control Room.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${statusClassName(
            data.status
          )}`}
        >
          {data.status}
        </span>
      </div>

      <div className="mt-4 space-y-3 text-xs text-[var(--oa-text-secondary)]">
        <p>
          tracking_sessions: {data.trackingSessions24h} · click_events: {data.clickEvents24h} ·
          orders: {data.orders24h} · attribution: {data.attribution24h}
        </p>
        <p className="text-[var(--oa-text-muted)]">
          visão agregada em {new Date(data.checkedAt).toLocaleString("pt-BR", { hour12: false })}
        </p>

        <button
          type="button"
          onClick={handleRun}
          className="landing-cta inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-70"
          disabled={running}
        >
          {running ? "Executando smoke real..." : "Rodar smoke real"}
        </button>

        {errorMessage ? (
          <div className="rounded-xl border border-[color:var(--oa-red)]/30 bg-[var(--oa-red-soft)] px-3 py-2 text-[12px] text-[var(--oa-text-primary)]">
            {errorMessage}
          </div>
        ) : null}

        {runResult ? (
          <div className="rounded-xl border border-[var(--oa-card-border)] bg-[color:var(--oa-card-inner)]/70 p-3 text-[12px] text-[var(--oa-text-secondary)]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${statusClassName(
                  runResult.status
                )}`}
              >
                {runResult.status}
              </span>
              <span>duração: {Math.max(1, Math.round(runResult.durationMs / 1000))}s</span>
              <span>
                checks ok: {passedChecks}/{runResult.checks.length}
              </span>
            </div>
            <p className="mt-2 text-[var(--oa-text-primary)]">{runResult.message}</p>
            <p className="mt-1 text-[var(--oa-text-muted)]">
              iniciado: {new Date(runResult.startedAt).toLocaleString("pt-BR", { hour12: false })} · finalizado: {new Date(runResult.finishedAt).toLocaleString("pt-BR", { hour12: false })}
            </p>
            {failedChecks.length > 0 ? (
              <div className="mt-3 space-y-2">
                {failedChecks.map((check) => (
                  <div
                    key={check.name}
                    className="rounded-lg border border-[color:var(--oa-red)]/20 bg-[var(--oa-red-soft)] px-3 py-2"
                  >
                    <p className="font-semibold text-[var(--oa-text-primary)]">{check.name}</p>
                    {check.details ? (
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words text-[11px] text-[var(--oa-text-secondary)]">
                        {JSON.stringify(check.details, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
