import RadarPanel from "@/components/radar/RadarPanel";
import { dashboardCopy } from "@/lib/copy/dashboardCopy";
import { landingCopy } from "@/lib/copy/landingCopy";

type RadarZoneKey =
  | "money_leak"
  | "losing_money"
  | "keep_watching"
  | "scale_opportunity";

export default function HeroSection() {
  const hero = landingCopy.hero;
  const mockup = landingCopy.mockup;

  const zoneItems = (mockup?.zones ?? []).map((zone) => ({
    key: zone.key,
    label:
      dashboardCopy.radarZoneLabels[
        zone.key as keyof typeof dashboardCopy.radarZoneLabels
      ] ?? zone.key,
    count: zone.count,
    actionLabel:
      dashboardCopy.decisionLabels[
        zone.key === "money_leak"
          ? "PAUSE"
          : zone.key === "losing_money"
            ? "ADJUST"
            : zone.key === "keep_watching"
              ? "OBSERVE"
              : "SCALE"
      ] ?? "",
  }));

  const kpis = (mockup?.kpis ?? []).map((kpi, index) => ({
    id: kpi.id || `kpi-${index}`,
    label: kpi.label,
    value: kpi.value,
    note: kpi.note,
  }));

  const alerts = (mockup?.alerts ?? []).map((alert, index) => ({
    id: alert.id || `alert-${index}`,
    zone: alert.zone as RadarZoneKey,
    text: alert.text,
  }));

  return (
    <section className="relative px-4 pb-8 pt-24 sm:px-6 lg:pb-12 lg:pt-28">
      <div className="mx-auto max-w-[1100px]">
        <div className="mx-auto max-w-[760px] text-center">
          <h1 className="font-[var(--font-landing-display)] text-3xl font-extrabold leading-[1.02] tracking-[-0.05em] text-slate-100 sm:text-4xl lg:text-6xl">
            {(hero.titleLines ?? []).map((line, i) => {
              const normalized = line.toLowerCase();
              const isPositive = normalized.includes("traz");
              const isNegative =
                normalized.includes("queimam") ||
                normalized.includes("perdendo");

              return (
                <span
                  key={`${i}-${line}`}
                  className={[
                    "block",
                    isPositive ? "text-cyan-300" : "",
                    isNegative ? "text-rose-300" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {line ?? ""}
                </span>
              );
            })}
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base lg:text-lg">
            {hero.subtitle ?? ""}
          </p>

          <div className="mt-7 flex justify-center">
            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="hero"
              className="w-full rounded-xl bg-cyan-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-300 hover:shadow-[0_14px_30px_rgba(34,211,238,0.35)] sm:w-auto"
            >
              {hero.primaryCtaLabel ?? ""}
            </button>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-[1080px] lg:mt-10">
          <div className="rounded-[28px] border border-white/8 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.08),transparent_38%)] p-2 shadow-[0_28px_80px_rgba(2,8,23,0.58)]">
            <RadarPanel
              title={mockup?.title ?? ""}
              zones={zoneItems}
              kpis={kpis}
              alertsTitle={mockup?.alertsTitle ?? ""}
              alerts={alerts}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
