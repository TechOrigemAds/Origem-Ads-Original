import Link from "next/link";
import { onboardingCopy } from "@/lib/onboarding/onboardingCopy";

export default function OnboardingEntryPage() {
  const copy = onboardingCopy.common;

  return (
    <main className="min-h-screen bg-[#050b18] px-6 py-10 text-slate-100">
      <div className="mx-auto w-full max-w-3xl rounded-2xl border border-blue-400/25 bg-blue-500/10 p-8">
        <p className="text-xs uppercase tracking-[0.1em] text-blue-200">{copy.entryEyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.entryTitle}</h1>
        <p className="mt-3 text-sm text-slate-300">{copy.entrySubtitle}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/onboarding/legal" className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950">
            {copy.entryPrimaryCtaLabel}
          </Link>
          <Link href="/connect-ads" className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white">
            {copy.entrySecondaryCtaLabel}
          </Link>
        </div>
      </div>
    </main>
  );
}
