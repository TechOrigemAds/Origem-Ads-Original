import { OnboardingStepShell } from "@/app/onboarding/_components/onboarding-step-shell";
import { saveIntegrationReadinessAction } from "@/app/onboarding/integration/actions";
import { IntegrationSubmitButton } from "@/app/onboarding/integration/integration-submit-button";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

const items = [
  { name: "has_ad_account", key: "hasAdAccountLabel" },
  { name: "has_pixel", key: "hasPixelLabel" },
  { name: "has_whatsapp_sales", key: "hasWhatsappSalesLabel" },
  { name: "has_order_tracking", key: "hasOrderTrackingLabel" },
  { name: "has_admin_access", key: "hasAdminAccessLabel" },
] as const;

export default function OnboardingIntegrationPage() {
  const stepCopy = onboardingCopy.steps.integration;
  const formCopy = onboardingCopy.integrationForm;

  return (
    <OnboardingStepShell
      step="integration"
      title={stepCopy.title}
      subtitle={stepCopy.subtitle}
      primaryCtaLabel={stepCopy.primaryCtaLabel}
      primaryCtaHref="/onboarding/setup"
      hidePrimaryCta
      secondaryCtaLabel={stepCopy.secondaryCtaLabel}
      secondaryCtaHref="/onboarding/goal"
    >
      <form action={saveIntegrationReadinessAction} className="space-y-6">
        <div>
          <p className="text-sm text-slate-300">{stepCopy.description}</p>
          <p className="mt-2 text-sm text-slate-400">{formCopy.description}</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm font-medium text-slate-200">{formCopy.checklistLabel}</p>

          <div className="mt-4 space-y-3">
            {items.map((item) => (
              <label
                key={item.name}
                className="flex items-start gap-3 rounded-xl border border-white/8 bg-slate-950/40 p-3"
              >
                <input
                  type="checkbox"
                  name={item.name}
                  className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900"
                />
                <span className="text-sm text-slate-100">{formCopy[item.key]}</span>
              </label>
            ))}
          </div>
        </div>

        <IntegrationSubmitButton
          label={formCopy.submitLabel}
          pendingLabel={formCopy.submittingLabel}
        />
      </form>
    </OnboardingStepShell>
  );
}
