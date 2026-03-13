import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { saveInsightAction } from "@/app/onboarding/insight/actions";
import { InsightSubmitButton } from "@/app/onboarding/insight/insight-submit-button";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";
import { getInsightContext } from "@/lib/onboarding/insight-context";

const DECISION_STYLES: Record<string, string> = {
  Parar: "border-rose-400/30 bg-rose-500/10 text-rose-100",
  Ajustar: "border-amber-400/30 bg-amber-500/10 text-amber-100",
  Observar: "border-slate-500/30 bg-slate-900/70 text-slate-100",
  Aumentar: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
};

export default async function OnboardingInsightPage() {
  const stepCopy = onboardingCopy.steps.insight;
  const formCopy = onboardingCopy.insightForm;
  const context = await getInsightContext();

  return (
    <OnboardingStepShell
      step="insight"
      title={stepCopy.title}
      subtitle={stepCopy.subtitle}
      primaryCtaLabel={stepCopy.primaryCtaLabel}
      primaryCtaHref="/dashboard"
      hidePrimaryCta
      secondaryCtaLabel={stepCopy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/integration"
    >
      <form action={saveInsightAction} className="space-y-6">
        <div>
          <p className="text-sm text-slate-300">{stepCopy.description}</p>
        </div>

        <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div>
            <p className="text-sm text-slate-400">{formCopy.diagnosisLabel}</p>
          </div>

          <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {formCopy.headlineLabel}
            </p>
            <p className="mt-2 text-lg font-semibold text-slate-100">{context.headline}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.summaryLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">{context.summary}</p>
            </div>

            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.trustLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">{context.trustNote}</p>
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {formCopy.decisionsLabel}
            </p>
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {context.decisions.map((decision) => (
                <article
                  key={decision.id}
                  className="rounded-2xl border border-white/8 bg-slate-950/60 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-1 text-xs font-semibold ${DECISION_STYLES[decision.decisionLabel] ?? DECISION_STYLES.Observar}`}
                    >
                      {decision.decisionLabel}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-200">
                      {decision.zoneLabel}
                    </span>
                  </div>
                  <h2 className="mt-3 text-base font-semibold text-white">{decision.title}</h2>
                  <p className="mt-2 text-sm text-slate-200">{decision.reason}</p>
                  <p className="mt-3 text-xs text-slate-400">{decision.evidence}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.nextActionLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">{context.nextAction}</p>
            </div>

            <div className="rounded-xl border border-white/8 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {formCopy.confidenceLabel}
              </p>
              <p className="mt-2 text-sm text-slate-100">
                {formCopy.confidenceLabels[context.confidenceLevel]}
              </p>
            </div>
          </div>

          {formCopy.followUpLabel && formCopy.followUpItems?.length ? (
            <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/10 p-4">
              <p className="text-xs uppercase tracking-wide text-cyan-200">
                {formCopy.followUpLabel}
              </p>
              <ul className="mt-3 space-y-2 text-sm text-slate-100">
                {formCopy.followUpItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <input type="hidden" name="headline" value={context.headline} />
        <input type="hidden" name="summary" value={`${context.summary} ${context.trustNote}`} />
        <input type="hidden" name="next_action" value={context.nextAction} />
        <input type="hidden" name="confidence_level" value={context.confidenceLevel} />
        <input type="hidden" name="setup_mode_snapshot" value={context.setupMode} />
        <input type="hidden" name="goal_snapshot" value={context.goal ?? ""} />
        <input
          type="hidden"
          name="integration_status_snapshot"
          value={context.integrationStatus}
        />
        <input type="hidden" name="sync_status_snapshot" value={context.syncStatus} />

        <InsightSubmitButton
          label={formCopy.submitLabel}
          pendingLabel={formCopy.submittingLabel}
        />
      </form>
    </OnboardingStepShell>
  );
}
