import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { journeyCopy } from "@/lib/copy/journeyCopy";
import { getInsightContext } from "@/lib/onboarding/insight-context";

export default async function AnalyzingPage() {
  const copy = journeyCopy.analyzing;
  const context = await getInsightContext();
  const hasRealSignals = context.source !== "heuristic";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-8 text-[#E5E2E1] sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.18),transparent_38%)]"
      />
      <div className="relative mx-auto max-w-5xl">
        <ProductNav />

        <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]">
            {copy.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1]">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[#D5C4AB]/80">
            {copy.subtitle}
          </p>

          <div className="mt-8 overflow-hidden rounded-full bg-white/10">
            <div className="h-2 w-full rounded-full bg-gradient-to-r from-[#FFB800] to-[#D99200]" />
          </div>

          <div className="mt-8 grid gap-4 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-5 md:grid-cols-3">
            {copy.steps.map((step, index) => (
              <div key={step}>
                <p className="text-xs uppercase tracking-[0.16em] text-[#D5C4AB]/60">
                  {index + 1}
                </p>
                <p className="mt-2 text-sm text-[#E5E2E1]">{step}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-[#FFB800]/20 bg-[#FFB800]/10 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#FFDCA1]">
              {hasRealSignals ? copy.readyTitle : copy.waitingTitle}
            </p>
            <p className="mt-2 text-sm text-[#F4EFE6]">
              {hasRealSignals ? copy.readyBody : copy.waitingBody}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/preview"
              className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
            >
              Abrir leitura
            </Link>
            <Link
              href="/dashboard/tracking-links"
              className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
            >
              Ver meus links
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}