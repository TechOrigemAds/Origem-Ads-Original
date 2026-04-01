"use client";

type RadarZoneKey =
  | "money_leak"
  | "losing_money"
  | "keep_watching"
  | "scale_opportunity";

type RadarZoneItem = {
  key: RadarZoneKey;
  label: string;
  count: number;
  actionLabel?: string;
};

type RadarKpiItem = {
  id: string;
  label: string;
  value: string;
  note?: string;
};

type RadarAlertItem = {
  id: string;
  zone: RadarZoneKey;
  text: string;
};

type RadarPanelProps = {
  eyebrow?: string;
  title: string;
  hint?: string;
  zones: RadarZoneItem[];
  selectedZone?: RadarZoneKey | null;
  onSelectZone?: (zone: RadarZoneKey | null) => void;
  clearFilterLabel?: string;
  kpis?: RadarKpiItem[];
  alertsTitle?: string;
  alerts?: RadarAlertItem[];
};

const zoneTone = {
  money_leak: {
    card: "border-rose-400/20 bg-rose-500/[0.07]",
    dot: "bg-rose-400",
    label: "text-rose-300",
    action: "bg-rose-500/12 text-rose-300",
  },
  losing_money: {
    card: "border-amber-300/20 bg-amber-400/[0.07]",
    dot: "bg-amber-300",
    label: "text-amber-300",
    action: "bg-amber-400/12 text-amber-300",
  },
  keep_watching: {
    card: "border-slate-400/20 bg-slate-500/[0.07]",
    dot: "bg-slate-300",
    label: "text-slate-200",
    action: "bg-slate-500/15 text-slate-200",
  },
  scale_opportunity: {
    card: "border-emerald-400/20 bg-emerald-500/[0.07]",
    dot: "bg-emerald-400",
    label: "text-emerald-300",
    action: "bg-emerald-500/15 text-emerald-300",
  },
} as const;

export default function RadarPanel({
  eyebrow,
  title,
  hint,
  zones,
  selectedZone = null,
  onSelectZone,
  clearFilterLabel,
  kpis = [],
  alertsTitle,
  alerts = [],
}: RadarPanelProps) {
  const hasAlerts = alerts.length > 0;
  const hasKpis = kpis.length > 0;
  const isInteractive = Boolean(onSelectZone);

  return (
    <div className="relative overflow-hidden rounded-[20px] border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
      <div className="border-b border-[#514532]/70 bg-[#1C1B1B] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          </div>

          <span className="rounded-md border border-[#514532]/80 bg-[#2A2A2A] px-3 py-1 text-[11px] text-[#D5C4AB]/85">
            app.origemads.com.br / radar
          </span>
        </div>
      </div>

      <div className={`grid ${hasAlerts ? "xl:grid-cols-[minmax(0,1fr)_240px]" : ""}`}>
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              {eyebrow ? (
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D5C4AB]/70">
                  {eyebrow}
                </p>
              ) : null}

              <h3 className="mt-2 text-2xl font-semibold text-[#E5E2E1] sm:text-[2rem] sm:leading-tight">
                {title}
              </h3>
            </div>

            {hint ? (
              <p className="max-w-xs text-sm leading-7 text-[#D5C4AB]/75">
                {hint}
              </p>
            ) : null}
          </div>

          {hasKpis ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {kpis.map((kpi) => (
                <article
                  key={kpi.id}
                  className="rounded-[14px] border border-[#514532]/70 bg-[#1C1B1B]/70 p-4"
                >
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#D5C4AB]/60">
                    {kpi.label}
                  </p>

                  <p className="mt-2 text-2xl font-extrabold text-[#E5E2E1]">
                    {kpi.value}
                  </p>

                  {kpi.note ? (
                    <p className="mt-1 text-xs text-[#D5C4AB]/70">{kpi.note}</p>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 xl:grid-cols-3">
            {zones.map((zone) => {
              const tone = zoneTone[zone.key];
              const selected = selectedZone === zone.key;

              return (
                <button
                  key={zone.key}
                  type="button"
                  disabled={!isInteractive}
                  className={`rounded-[14px] border p-4 text-left transition hover:-translate-y-0.5 ${tone.card} ${
                    selected ? "ring-2 ring-[#FFB800]/35" : ""
                  } ${isInteractive ? "" : "cursor-default"}`}
                  onClick={() =>
                    isInteractive
                      ? onSelectZone?.(selected ? null : zone.key)
                      : undefined
                  }
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.12em] ${tone.label}`}
                    >
                      {zone.label}
                    </span>
                  </div>

                  <p className="text-3xl font-extrabold text-[#E5E2E1]">
                    {zone.count}
                  </p>

                  {zone.actionLabel ? (
                    <div
                      className={`mt-4 rounded-[10px] px-3 py-2 text-center text-xs font-bold uppercase tracking-[0.08em] ${tone.action}`}
                    >
                      {zone.actionLabel}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>

          {isInteractive && clearFilterLabel ? (
            <button
              type="button"
              className="mt-4 rounded-[12px] border border-[#514532]/70 bg-[#1C1B1B] px-4 py-2 text-sm text-[#E5E2E1] transition hover:bg-[#2A2A2A]"
              onClick={() => onSelectZone?.(null)}
            >
              {clearFilterLabel}
            </button>
          ) : null}
        </div>

        {hasAlerts ? (
          <aside className="border-t border-[#514532]/70 bg-[#161616] p-5 xl:border-l xl:border-t-0">
            {alertsTitle ? (
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                {alertsTitle}
              </p>
            ) : null}

            <div className="mt-3 space-y-3">
              {alerts.map((alert, index) => {
                const tone = zoneTone[alert.zone];

                return (
                  <article
                    key={alert.id}
                    className="rounded-[12px] border border-[#514532]/60 bg-[#1C1B1B] px-3 py-3 text-xs leading-relaxed text-[#D5C4AB]/85 shadow-[0_12px_40px_rgba(0,0,0,0.28)]"
                    style={{ animationDelay: `${index * 120}ms` }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
                      {alert.text}
                    </span>
                  </article>
                );
              })}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}