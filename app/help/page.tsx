import Link from "next/link";
import ProductNav from "@/components/layout/ProductNav";
import { helpCopy } from "@/lib/copy/helpCopy";
import { helpQuickLinks, helpTopics } from "@/lib/site/navigation";

const recommendedFlow = [
  "Crie seu primeiro link.",
  "Use esse link no anúncio, campanha ou canal que você quer acompanhar.",
  "Abra a leitura quando os sinais começarem a aparecer.",
  "Volte ao painel para revisar o que merece atenção.",
];

const returnLoop = [
  "Links para criar, copiar e organizar o que está em circulação.",
  "Leitura para entender o que revisar, ajustar, aumentar ou parar.",
  "Painel para acompanhar a rotina depois que o produto já começou a ler.",
];

export default function HelpPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0E0E0E] px-4 py-8 text-[#E5E2E1] sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,184,0,0.08),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(90,74,38,0.20),transparent_40%)]"
      />

      <div className="relative mx-auto max-w-6xl">
        <ProductNav />

        <section className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]">
            {helpCopy.hero.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-[#E5E2E1] sm:text-4xl">
            {helpCopy.hero.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-[#D5C4AB]/80">
            {helpCopy.hero.subtitle}
          </p>

          <p className="mt-8 text-xs uppercase tracking-[0.2em] text-[#D5C4AB]/60">
            {helpCopy.sections.quickLinksEyebrow}
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[#E5E2E1]">
            {helpCopy.sections.quickLinksTitle}
          </h2>

          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {helpQuickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-5 transition-colors hover:border-[#6B5B43] hover:bg-[#23211F]"
              >
                <p className="text-sm font-semibold text-[#E5E2E1]">
                  {link.label}
                </p>
                <p className="mt-2 text-sm text-[#D5C4AB]/80">
                  {link.description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <div className="rounded-3xl border border-[#514532]/70 bg-[linear-gradient(180deg,#131313_0%,#0E0E0E_100%)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]/60">
              {helpCopy.sections.productMapEyebrow}
            </p>
            <div className="mt-4 space-y-4">
              {helpTopics.map((topic) => (
                <article
                  key={topic.title}
                  className="rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/70 p-4"
                >
                  <h2 className="text-lg font-semibold text-[#E5E2E1]">
                    {topic.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#D5C4AB]/80">
                    {topic.description}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <aside className="rounded-3xl border border-[#FFB800]/20 bg-[linear-gradient(180deg,rgba(255,184,0,0.10),rgba(255,184,0,0.04))] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
            <p className="text-xs uppercase tracking-[0.2em] text-[#FFDCA1]">
              {helpCopy.sections.recommendedFlowEyebrow}
            </p>
            <ol className="mt-4 space-y-3 text-sm text-[#F4EFE6]">
              {recommendedFlow.map((step, index) => (
                <li key={step}>
                  {index + 1}. {step}
                </li>
              ))}
            </ol>

            <div className="mt-6 rounded-2xl border border-[#514532]/70 bg-[#1C1B1B]/60 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[#D5C4AB]/70">
                {helpCopy.sections.returnLoopEyebrow}
              </p>
              <h2 className="mt-2 text-lg font-semibold text-[#E5E2E1]">
                {helpCopy.sections.returnLoopTitle}
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#EDE7DA]">
                {returnLoop.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/dashboard/tracking-links/new"
                className="rounded-xl bg-[#FFB800] px-4 py-2 text-sm font-semibold text-[#271900]"
              >
                Criar link
              </Link>
              <Link
                href="/dashboard/tracking-links"
                className="rounded-xl border border-[#514532]/70 px-4 py-2 text-sm text-[#E5E2E1]"
              >
                Ver meus links
              </Link>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}