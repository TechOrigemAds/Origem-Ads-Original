import Link from "next/link";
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
    <section className="relative overflow-hidden px-6 pb-14 pt-16 lg:pb-20 lg:pt-20">
      <div className="mx-auto max-w-[1140px]">
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex rounded-full border border-cyan-300/20 bg-cyan-400/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-200">
            {hero.eyebrow ?? ""}
          </p>

          <h1 className="mt-6 font-[var(--font-landing-display)] text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-100 sm:text-5xl lg:text-6xl">
            {(hero.titleLines ?? []).map((line, i) => (
              <span key={i} className="block">
                {line ?? ""}
              </span>
            ))}
          </h1>

          <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed text-slate-300 sm:text-lg">
            {hero.subtitle ?? ""}
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="hero"
              className="rounded-xl bg-cyan-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-300 hover:shadow-[0_14px_30px_rgba(34,211,238,0.35)]"
            >
              {hero.primaryCtaLabel ?? ""}
            </button>

            <Link
              href="#como-funciona"
              className="text-sm font-medium text-slate-300 underline-offset-4 transition-colors hover:text-white hover:underline"
            >
              {hero.secondaryCtaLabel ?? ""}
            </Link>
          </div>

          <p className="mx-auto mt-4 max-w-xl text-xs text-slate-500">
            {hero.microcopy ?? ""}
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-[1080px]">
          <RadarPanel
            title={mockup?.title ?? ""}
            zones={zoneItems}
            kpis={kpis}
            alertsTitle={mockup?.alertsTitle ?? ""}
            alerts={alerts}
          />
        </div>
      </div>
    </section>
  );
}
