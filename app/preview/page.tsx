import Link from "next/link";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";
import {
  loadReadingContext,
  type ReadingSignal,
  type ReadingSignalTone,
} from "@/lib/preview/reading-flow";

function toneClasses(tone: ReadingSignalTone) {
  if (tone === "good") {
    return {
      shell: "border-emerald-400/20 bg-emerald-400/[0.06]",
      badge: "bg-emerald-400/14 text-emerald-200 ring-1 ring-emerald-300/20",
      dot: "bg-emerald-300",
      badgeText: "Bom sinal",
    };
  }

  if (tone === "review") {
    return {
      shell: "border-amber-400/20 bg-amber-400/[0.06]",
      badge: "bg-amber-400/14 text-amber-100 ring-1 ring-amber-300/20",
      dot: "bg-amber-300",
      badgeText: "Revisar",
    };
  }

  return {
    shell: "border-white/10 bg-white/[0.03]",
    badge: "bg-white/10 text-white/75 ring-1 ring-white/10",
    dot: "bg-white/60",
    badgeText: "Observar",
  };
}

export default async function PreviewPage() {
  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpreview");
  }

  if (flowGate.hasActiveSubscription) {
    redirect("/dashboard");
  }

  const reading = await loadReadingContext();

  if (reading.source === "heuristic") {
    redirect("/dashboard/tracking-links/new");
  }

  if (reading.signals.length === 0) {
    redirect("/dashboard/tracking-links");
  }

  return (
    <main className="min-h-screen bg-[#0D0D0D] px-4 py-8 text-[#F7F3EE] sm:px-6 lg:px-8">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.10),transparent_34%)]" />
      <div className="pointer-events-none fixed right-0 top-0 h-[32rem] w-[26rem] bg-[radial-gradient(circle_at_top_right,rgba(255,184,0,0.08),transparent_42%)]" />

      <div className="relative mx-auto max-w-5xl">
        <ProductNav />

        <section className="mt-4 rounded-[32px] border border-[#514532]/75 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_24%),linear-gradient(180deg,#131313_0%,#0D0D0D_100%)] p-8 shadow-[0_26px_80px_rgba(0,0,0,0.34)] sm:p-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#F7D77A]">
              Sua primeira leitura
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#F7F3EE] sm:text-5xl">
              {reading.headline}
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#D5C4AB]/82 sm:text-base">
              {reading.supportText}
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-[30px] border border-[#6E5520]/65 bg-[linear-gradient(180deg,rgba(28,28,28,0.96),rgba(18,18,18,0.96))] shadow-[0_24px_80px_rgba(0,0,0,0.34)]">
            <div className="grid gap-px bg-white/10 sm:grid-cols-2">
              {reading.signals.map((signal: ReadingSignal) => {
                const styles = toneClasses(signal.tone);

                return (
                  <div
                    key={`${signal.eyebrow}-${signal.title}`}
                    className={`p-6 text-left ${styles.shell}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">
                          {signal.eyebrow}
                        </p>
                        <p className="mt-3 text-2xl font-semibold text-[#F7F3EE]">
                          {signal.title}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${styles.badge}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
                        {styles.badgeText}
                      </span>
                    </div>

                    <p className="mt-5 text-sm leading-6 text-[#D5C4AB]/82">
                      {signal.summary}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-white/10 px-6 py-6 text-center">
              <p className="text-2xl font-medium text-[#F7F3EE] sm:text-3xl">
                Você já viu o começo.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center gap-3">
            <Link
              href="/paywall"
              className="inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-[#FFB800] px-6 text-base font-semibold text-[#2A1A00] transition hover:brightness-105"
            >
              Abrir leitura completa
            </Link>

            <Link
              href="/dashboard/tracking-links"
              className="inline-flex min-h-12 items-center justify-center rounded-2xl px-4 text-sm text-[#D5C4AB]/78 transition hover:text-[#F7F3EE]"
            >
              Voltar para meus links
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}