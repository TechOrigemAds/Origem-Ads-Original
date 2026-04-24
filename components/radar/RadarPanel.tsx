"use client";

import type { CSSProperties } from "react";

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

type RingStyle = CSSProperties & {
  "--tw-ring-color": string;
};

const zoneTone = {
  money_leak: {
    cardBorder: "color-mix(in srgb, var(--oa-red) 24%, transparent 76%)",
    cardBackground: "var(--oa-red-soft)",
    dot: "color-mix(in srgb, var(--oa-red) 90%, white 10%)",
    label: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
    actionBackground: "var(--oa-red-soft)",
    actionColor: "color-mix(in srgb, var(--oa-red) 72%, white 28%)",
  },
  losing_money: {
    cardBorder: "color-mix(in srgb, var(--oa-primary) 24%, transparent 76%)",
    cardBackground: "var(--oa-amber-soft)",
    dot: "var(--oa-primary)",
    label: "var(--oa-primary-light)",
    actionBackground: "var(--oa-amber-soft)",
    actionColor: "var(--oa-primary-light)",
  },
  keep_watching: {
    cardBorder:
      "color-mix(in srgb, var(--oa-outline-variant) 46%, transparent 54%)",
    cardBackground:
      "color-mix(in srgb, var(--oa-card-border) 14%, transparent 86%)",
    dot: "var(--oa-text-secondary)",
    label: "var(--oa-text-secondary)",
    actionBackground:
      "color-mix(in srgb, var(--oa-card-border) 18%, transparent 82%)",
    actionColor: "var(--oa-text-secondary)",
  },
  scale_opportunity: {
    cardBorder: "color-mix(in srgb, var(--oa-green) 22%, transparent 78%)",
    cardBackground: "color-mix(in srgb, var(--oa-green) 10%, transparent 90%)",
    dot: "color-mix(in srgb, var(--oa-green) 88%, white 12%)",
    label: "color-mix(in srgb, var(--oa-green) 72%, white 28%)",
    actionBackground: "color-mix(in srgb, var(--oa-green) 10%, transparent 90%)",
    actionColor: "color-mix(in srgb, var(--oa-green) 72%, white 28%)",
  },
} as const;

const panelStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 76%, transparent 24%)",
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--oa-card) 96%, black 4%) 0%, var(--oa-bg) 100%)",
  boxShadow: "0 30px 80px rgba(0, 0, 0, 0.34)",
} as const;

const topBarStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 72%, transparent 28%)",
  background: "color-mix(in srgb, var(--oa-surface-low) 86%, black 14%)",
} as const;

const shellTagStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 80%, transparent 20%)",
  background: "color-mix(in srgb, var(--oa-surface-high) 90%, black 10%)",
  color: "var(--oa-text-secondary)",
} as const;

const kpiStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 70%, transparent 30%)",
  background: "color-mix(in srgb, var(--oa-surface-low) 72%, transparent 28%)",
} as const;

const alertAsideStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 72%, transparent 28%)",
  background: "color-mix(in srgb, var(--oa-surface) 86%, black 14%)",
} as const;

const alertItemStyle = {
  borderColor:
    "color-mix(in srgb, var(--oa-outline-variant) 58%, transparent 42%)",
  background: "color-mix(in srgb, var(--oa-surface-low) 82%, black 18%)",
  boxShadow: "0 12px 40px rgba(0, 0, 0, 0.2)",
} as const;

function createZoneButtonStyle(params: {
  borderColor: string;
  background: string;
}): RingStyle {
  return {
    borderColor: params.borderColor,
    background: params.background,
    color: "var(--oa-text-primary)",
    "--tw-ring-color":
      "color-mix(in srgb, var(--oa-primary) 30%, transparent 70%)",
  };
}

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
    <div
      className="relative overflow-hidden rounded-[20px] border"
      style={panelStyle}
    >
      <div className="border-b px-4 py-3 sm:px-5" style={topBarStyle}>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: "#ff5f57" }}
            />
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: "#febc2e" }}
            />
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: "#28c840" }}
            />
          </div>

          <span
            className="rounded-md border px-3 py-1 text-[11px]"
            style={shellTagStyle}
          >
            app.origemads.com.br / radar
          </span>
        </div>
      </div>

      <div
        className={`grid ${
          hasAlerts ? "xl:grid-cols-[minmax(0,1fr)_240px]" : ""
        }`}
      >
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              {eyebrow ? (
                <p
                  className="text-[11px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: "var(--oa-text-muted)" }}
                >
                  {eyebrow}
                </p>
              ) : null}

              <h3
                className="mt-2 text-2xl font-semibold sm:text-[2rem] sm:leading-tight"
                style={{ color: "var(--oa-text-primary)" }}
              >
                {title}
              </h3>
            </div>

            {hint ? (
              <p
                className="max-w-xs text-sm leading-7"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                {hint}
              </p>
            ) : null}
          </div>

          {hasKpis ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {kpis.map((kpi) => (
                <article
                  key={kpi.id}
                  className="rounded-[14px] border p-4"
                  style={kpiStyle}
                >
                  <p
                    className="text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: "var(--oa-text-muted)" }}
                  >
                    {kpi.label}
                  </p>

                  <p
                    className="mt-2 text-2xl font-extrabold"
                    style={{ color: "var(--oa-text-primary)" }}
                  >
                    {kpi.value}
                  </p>

                  {kpi.note ? (
                    <p
                      className="mt-1 text-xs"
                      style={{ color: "var(--oa-text-secondary)" }}
                    >
                      {kpi.note}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 xl:grid-cols-3">
            {zones.map((zone) => {
              const tone = zoneTone[zone.key];
              const selected = selectedZone === zone.key;
              const zoneButtonStyle: RadarZoneButtonStyle = {
                borderColor: tone.cardBorder,
                background: tone.cardBackground,
                color: "var(--oa-text-primary)",
                "--tw-ring-color":
                  "color-mix(in srgb, var(--oa-primary) 30%, transparent 70%)",
              };

              return (
                <button
                  key={zone.key}
                  type="button"
                  disabled={!isInteractive}
                  className={`rounded-[14px] border p-4 text-left transition hover:-translate-y-0.5 ${
                    selected ? "ring-2" : ""
                  } ${isInteractive ? "" : "cursor-default"}`}
                  style={createZoneButtonStyle({
                    borderColor: tone.cardBorder,
                    background: tone.cardBackground,
                  })}
                  onClick={() =>
                    isInteractive
                      ? onSelectZone?.(selected ? null : zone.key)
                      : undefined
                  }
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: tone.dot }}
                    />
                    <span
                      className="text-[11px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: tone.label }}
                    >
                      {zone.label}
                    </span>
                  </div>

                  <p
                    className="text-3xl font-extrabold"
                    style={{ color: "var(--oa-text-primary)" }}
                  >
                    {zone.count}
                  </p>

                  {zone.actionLabel ? (
                    <div
                      className="mt-4 rounded-[10px] px-3 py-2 text-center text-xs font-bold uppercase tracking-[0.08em]"
                      style={{
                        background: tone.actionBackground,
                        color: tone.actionColor,
                      }}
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
              className="mt-4 rounded-[12px] border px-4 py-2 text-sm transition-colors"
              style={{
                borderColor: "var(--oa-card-border)",
                background:
                  "color-mix(in srgb, var(--oa-surface-low) 82%, black 18%)",
                color: "var(--oa-text-primary)",
              }}
              onClick={() => onSelectZone?.(null)}
            >
              {clearFilterLabel}
            </button>
          ) : null}
        </div>

        {hasAlerts ? (
          <aside
            className="border-t p-5 xl:border-l xl:border-t-0"
            style={alertAsideStyle}
          >
            {alertsTitle ? (
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.16em]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                {alertsTitle}
              </p>
            ) : null}

            <div className="mt-3 space-y-3">
              {alerts.map((alert, index) => {
                const tone = zoneTone[alert.zone];

                return (
                  <article
                    key={alert.id}
                    className="rounded-[12px] border px-3 py-3 text-xs leading-relaxed"
                    style={{
                      ...alertItemStyle,
                      animationDelay: `${index * 120}ms`,
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: tone.dot }}
                      />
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