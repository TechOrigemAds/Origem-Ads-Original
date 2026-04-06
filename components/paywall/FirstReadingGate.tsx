import Link from "next/link";

type ReadingItem = {
  label: string;
  name: string;
  clicks: number;
  conversations: number;
};

type FirstReadingGateProps = {
  eyebrow?: string;
  headline?: string;
  supportText?: string;
  best?: ReadingItem;
  review?: ReadingItem;
  continueHref?: string;
  backHref?: string;
  continueLabel?: string;
  backLabel?: string;
};

export default function FirstReadingGate({
  eyebrow = "Sua primeira leitura",
  headline = "Já apareceu uma diferença real",
  supportText = "Seus links já começaram a mostrar diferença entre o que traz conversa e o que pede revisão.",
  best = {
    label: "Melhor começo até agora",
    name: "Instagram Bio",
    clicks: 14,
    conversations: 6,
  },
  review = {
    label: "Pede revisão",
    name: "Promo Maio",
    clicks: 16,
    conversations: 2,
  },
  continueHref = "/checkout",
  backHref = "/dashboard/tracking-links",
  continueLabel = "Continuar minha leitura",
  backLabel = "Voltar para meus links",
}: FirstReadingGateProps) {
  return (
    <main className="min-h-screen bg-[#0b0b0c] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-16 sm:px-8 sm:py-24">
        <section className="space-y-10">
          <header className="space-y-5 text-center">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-white/55">
              {eyebrow}
            </p>

            <div className="mx-auto max-w-2xl space-y-4">
              <h1 className="text-4xl font-semibold tracking-[-0.04em] text-white sm:text-5xl md:text-6xl">
                {headline}
              </h1>

              <p className="mx-auto max-w-xl text-base leading-7 text-white/68 sm:text-lg">
                {supportText}
              </p>
            </div>
          </header>

          <section className="rounded-[32px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.02),0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-sm sm:p-8">
            <div className="space-y-8">
              <ReadingRow
                label={best.label}
                name={best.name}
                clicks={best.clicks}
                conversations={best.conversations}
              />

              <div className="h-px w-full bg-white/10" />

              <ReadingRow
                label={review.label}
                name={review.name}
                clicks={review.clicks}
                conversations={review.conversations}
              />

              <div className="pt-2 text-center">
                <p className="text-2xl font-medium tracking-[-0.03em] text-white sm:text-3xl">
                  Você já saiu do escuro.
                </p>
              </div>
            </div>
          </section>

          <section className="mx-auto max-w-xl space-y-4 text-center">
            <h2 className="text-xl font-medium tracking-[-0.03em] text-white sm:text-2xl">
              Ao continuar, você vê com mais clareza
            </h2>

            <ul className="space-y-3 text-sm leading-6 text-white/68 sm:text-base">
              <li>qual link realmente puxa conversa</li>
              <li>onde vale revisar antes de investir mais</li>
              <li>o que ajustar, observar ou aumentar</li>
            </ul>
          </section>

          <section className="mx-auto flex w-full max-w-md flex-col items-center gap-4 pt-2">
            <Link
              href={continueHref}
              className="inline-flex w-full items-center justify-center rounded-full bg-white px-6 py-4 text-base font-medium text-black transition hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-white/40"
            >
              {continueLabel}
            </Link>

            <Link
              href={backHref}
              className="text-sm font-medium text-white/55 transition hover:text-white/80"
            >
              {backLabel}
            </Link>
          </section>
        </section>
      </div>
    </main>
  );
}

function ReadingRow({
  label,
  name,
  clicks,
  conversations,
}: {
  label: string;
  name: string;
  clicks: number;
  conversations: number;
}) {
  return (
    <div className="space-y-3 text-center">
      <p className="text-sm font-medium uppercase tracking-[0.14em] text-white/45">
        {label}
      </p>

      <p className="text-2xl font-semibold tracking-[-0.03em] text-white sm:text-3xl">
        {name}
      </p>

      <p className="text-base text-white/65 sm:text-lg">
        {clicks} cliques · {conversations} conversas
      </p>
    </div>
  );
}