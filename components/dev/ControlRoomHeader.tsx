import type { ControlRoomExecutiveSummary } from "@/components/dev/types";

type ControlRoomHeaderProps = {
  adminEmail: string;
  generatedAt: string;
  executiveSummary: ControlRoomExecutiveSummary;
};

function statusClassName(status: ControlRoomExecutiveSummary["status"]): string {
  if (status === "CRITICAL") return "control-room-status-chip control-room-status-critical";
  if (status === "WARNING") return "control-room-status-chip control-room-status-warning";
  return "control-room-status-chip control-room-status-pass";
}

export default function ControlRoomHeader({
  adminEmail,
  generatedAt,
  executiveSummary,
}: ControlRoomHeaderProps) {
  return (
    <header className="control-room-card rounded-3xl p-6 sm:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="control-room-eyebrow text-xs uppercase tracking-[0.35em]">Sala de Operação</p>
          <h1 className="mt-3 text-3xl font-semibold text-[var(--oa-text-primary)] md:text-4xl">
            Origem Ads · visão crítica do motor
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--oa-text-secondary)] sm:text-[15px]">
            Tracking, atribuição, radar e ações operacionais no mesmo lugar. A base do tracking e
            da atribuição é real. Métricas de infra estimadas continuam marcadas como leitura de
            apoio.
          </p>
        </div>

        <div className="space-y-2 lg:text-right">
          <div
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] ${statusClassName(
              executiveSummary.status
            )}`}
          >
            <span className="h-2 w-2 rounded-full bg-current opacity-80" />
            {executiveSummary.status}
          </div>
          <p className="text-xs text-[var(--oa-text-secondary)]">
            fallback: {executiveSummary.fallback} · incidentes ativos: {executiveSummary.brokenActive} ·
            dívida histórica: {executiveSummary.brokenAcknowledgedHistoricalDebt} · missing: {executiveSummary.missing}
          </p>
          <p className="text-xs text-[var(--oa-text-muted)]">admin: {adminEmail}</p>
          <p className="text-xs text-[var(--oa-text-muted)]">
            snapshot: {new Date(generatedAt).toLocaleString("pt-BR", { hour12: false })}
          </p>
        </div>
      </div>
    </header>
  );
}
