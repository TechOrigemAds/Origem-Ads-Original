import Link from "next/link";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { previewCopy } from "@/lib/copy/previewCopy";
import { getInsightContext } from "@/lib/onboarding/insight-context";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

export default async function PreviewPage() {
  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpreview");
  }

  if (!flowGate.decision) {
    redirect("/paywall?entry=preview_blocked");
  }

  if (flowGate.decision.destination !== "/preview") {
    redirect(flowGate.decision.destination);
  }

  const copy = previewCopy;
  const context = await getInsightContext();
  const primaryDecision = context.decisions[0] ?? null;

  return (
    <main className="min-h-screen bg-[#050b18] px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-slate-800/80 bg-slate-950/70 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">{copy.hero.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">{copy.hero.title}</h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-300">{copy.hero.subtitle}</p>

          <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
            <div className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{copy.labels.observed}</p>
                <p className="mt-2 text-base text-white">{context.headline}</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{copy.labels.meaning}</p>
                <p className="mt-2 text-sm text-slate-200">{context.summary}</p>
              </div>

              <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-amber-100">{copy.labels.nextAction}</p>
                <p className="mt-2 text-sm text-white">{primaryDecision?.reason ?? context.nextAction}</p>
              </div>
            </div>

            <aside className="rounded-3xl border border-white/10 bg-slate-950/55 p-5">
              <p className="text-sm font-semibold text-white">{copy.labels.lockedTitle}</p>
              <ul className="mt-4 space-y-2 text-sm text-slate-300">
                {copy.lockedItems.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cyan-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/paywall?entry=preview"
                  className="rounded-xl bg-white px-4 py-3 text-center text-sm font-semibold text-slate-950"
                >
                  {copy.primaryCtaLabel}
                </Link>
                <Link
                  href="/connect-ads"
                  className="rounded-xl border border-white/20 px-4 py-3 text-center text-sm text-white"
                >
                  {copy.secondaryCtaLabel}
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}

