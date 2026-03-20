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

const zoneStyles: Record<RadarZoneKey, string> = {
  money_leak:
    "border-rose-400/35 bg-rose-500/12 text-rose-100 shadow-[0_0_0_1px_rgba(251,113,133,0.2),0_14px_35px_rgba(136,19,55,0.25)]",
  losing_money:
    "border-amber-300/35 bg-amber-400/12 text-amber-100 shadow-[0_0_0_1px_rgba(252,211,77,0.2),0_14px_35px_rgba(120,53,15,0.25)]",
  keep_watching:
    "border-slate-400/35 bg-slate-500/12 text-slate-100 shadow-[0_0_0_1px_rgba(148,163,184,0.2),0_14px_35px_rgba(30,41,59,0.28)]",
  scale_opportunity:
    "border-emerald-300/35 bg-emerald-500/12 text-emerald-100 shadow-[0_0_0_1px_rgba(110,231,183,0.2),0_14px_35px_rgba(6,78,59,0.25)]",
};

const zoneDotStyles: Record<RadarZoneKey, string> = {
  money_leak: "bg-rose-400",
  losing_money: "bg-amber-300",
  keep_watching: "bg-slate-300",
  scale_opportunity: "bg-emerald-400",
};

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
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0a1228]/92 shadow-[0_0_0_1px_rgba(148,163,184,0.08),0_28px_70px_rgba(2,6,23,0.58)]">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
        </div>
        <span className="rounded-md border border-cyan-300/20 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-cyan-200">
          Radar
        </span>
      </div>

      <div className={`grid gap-0 ${hasAlerts ? "xl:grid-cols-[minmax(0,1fr)_270px]" : ""}`}>
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              {eyebrow ? (
                <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{eyebrow}</p>
              ) : null}
              <h3 className="mt-1 text-xl font-semibold text-slate-100 sm:text-2xl">{title}</h3>
            </div>
            {hint ? <p className="max-w-xs text-sm text-slate-400">{hint}</p> : null}
          </div>

          {hasKpis ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {kpis.map((kpi) => (
                <article
                  key={kpi.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">{kpi.label}</p>
                  <p className="mt-1.5 text-xl font-bold text-slate-100">{kpi.value}</p>
                  {kpi.note ? <p className="mt-1 text-xs text-slate-500">{kpi.note}</p> : null}
                </article>
              ))}
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 lg:grid-cols-2 2xl:grid-cols-4">
            {zones.map((zone) => {
              const selected = selectedZone === zone.key;
              return (
                <button
                  key={zone.key}
                  type="button"
                  disabled={!isInteractive}
                  className={`flex min-h-[132px] flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    zoneStyles[zone.key]
                  } ${selected ? "ring-2 ring-white/70" : "hover:border-white/40"} ${
                    isInteractive ? "" : "cursor-default"
                  }`}
                  onClick={() =>
                    isInteractive ? onSelectZone?.(selected ? null : zone.key) : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs uppercase tracking-[0.13em] text-white/75">
                      {zone.label}
                    </span>
                    <span className={`h-2.5 w-2.5 rounded-full ${zoneDotStyles[zone.key]}`} />
                  </div>
                  <div>
                    <p className="text-3xl font-semibold text-white">{zone.count}</p>
                    {zone.actionLabel ? (
                      <p className="mt-1 text-sm font-medium text-white/90">{zone.actionLabel}</p>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {isInteractive && clearFilterLabel ? (
            <button
              type="button"
              className="mt-4 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.07]"
              onClick={() => onSelectZone?.(null)}
            >
              {clearFilterLabel}
            </button>
          ) : null}
        </div>

        {hasAlerts ? (
          <aside className="border-t border-white/10 bg-slate-950/55 p-5 xl:border-l xl:border-t-0">
            {alertsTitle ? (
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                {alertsTitle}
              </p>
            ) : null}
            <div className="mt-3 space-y-2">
              {alerts.map((alert) => (
                <article
                  key={alert.id}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs leading-relaxed text-slate-300"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${zoneDotStyles[alert.zone]}`} />
                    {alert.text}
                  </span>
                </article>
              ))}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
