import { DM_Sans, Syne } from "next/font/google";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import "@/app/landing-theme.css";
import { paywallCopy } from "@/lib/copy/paywallCopy";
import { resolveBillingSelection } from "@/lib/billingConfig";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-landing-body",
});

const syne = Syne({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-landing-display",
  weight: ["500", "600", "700", "800"],
});

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="M5 10.5l3.2 3.2L15 7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6L10 2.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path
        d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path
        d="M8 7H4v4M16 17h4v-4M5.5 10A7 7 0 0 1 17 6.5L20 9M18.5 14A7 7 0 0 1 7 17.5L4 15"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
      <path
        d="M7 11V8a5 5 0 1 1 10 0v3M6 11h12v9H6v-9Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function normalizePeriod(period?: string) {
  return (period ?? "/mês").replace(/\s+/g, "");
}

export default async function PaywallPage() {
  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpaywall");
  }

  if (flowGate.hasActiveSubscription) {
    redirect("/dashboard");
  }

  const requestHeaders = await headers();
  const billingContext = {
    countryCode: requestHeaders.get("x-vercel-ip-country"),
    acceptLanguage: requestHeaders.get("accept-language"),
  };

  const protecaoSelection = resolveBillingSelection({
    plan: "protecao",
    ...billingContext,
  });
  const lucroSelection = resolveBillingSelection({
    plan: "lucro",
    ...billingContext,
  });

  const copy = paywallCopy;
  const protecaoPrice = protecaoSelection?.displayPrice ?? "R$197";
  const lucroPrice = lucroSelection?.displayPrice ?? "R$397";
  const protecaoPeriod = normalizePeriod();
  const lucroPeriod = normalizePeriod();

  return (
    <main
      className={`${dmSans.variable} ${syne.variable} landing-theme relative min-h-screen overflow-x-clip bg-[var(--oa-bg)] font-[var(--font-landing-body)] text-[var(--oa-text-primary)]`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(180deg,var(--oa-surface-lowest)_0%,var(--oa-surface)_42%,var(--oa-surface-low)_78%,var(--oa-surface-lowest)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-20 -top-40 z-0 h-[560px] w-[560px] rounded-full bg-[color:var(--oa-spotlight)] opacity-35 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-28 bottom-[14%] z-0 h-[460px] w-[460px] rounded-full bg-[color:var(--oa-spotlight)] opacity-20 blur-[120px]"
      />

      <div className="relative z-10 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1120px]">
          <ProductNav />

          <section className="pt-6 sm:pt-8">
            <div className="mx-auto max-w-[760px] text-center">
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--oa-amber)]">
                {copy.hero.eyebrow}
              </p>
              <h1
                className="mt-3 font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl lg:text-[3.5rem]"
                style={{ color: "var(--oa-text-primary)" }}
              >
                Desbloqueie a leitura completa
              </h1>
              <p
                className="mx-auto mt-4 max-w-2xl text-sm sm:text-base"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                Você já viu um primeiro sinal real. Agora continue com mais clareza para entender o que proteger, o que ajustar e onde vale investir melhor.
              </p>
              <div className="mt-5">
                <Link
                  href="/preview"
                  className="text-sm font-medium transition-colors hover:text-[var(--oa-text-primary)]"
                  style={{ color: "var(--oa-text-muted)" }}
                >
                  Revisar primeira leitura
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section
        className="relative px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pb-20 lg:pt-12"
        style={{ background: "var(--oa-surface-low)" }}
      >
        <div className="mx-auto max-w-[1120px]">
          <div className="mt-6 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
            <article
              className="relative overflow-visible rounded-[22px] border p-7 sm:p-8"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--oa-primary) 38%, var(--oa-outline-variant) 62%)",
                background:
                  "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-high) 60%, var(--oa-surface) 40%) 0%, var(--oa-surface) 100%)",
                boxShadow:
                  "0 22px 60px rgba(0,0,0,0.34), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 36%, transparent)",
              }}
            >
              <div
                className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.18em]"
                style={{
                  background: "var(--oa-amber)",
                  color: "var(--oa-on-primary)",
                  boxShadow: "0 8px 20px rgba(0,0,0,0.24)",
                }}
              >
                Mais escolhido
              </div>

              <h2
                className="text-[2rem] font-extrabold tracking-[-0.04em]"
                style={{ color: "var(--oa-amber)" }}
              >
                Plano Proteção
              </h2>

              <p className="mt-2 text-base" style={{ color: "var(--oa-text-secondary)" }}>
                A escolha natural para começar com segurança.
              </p>

              <div className="mt-8 flex items-end gap-2">
                <span
                  className="text-5xl font-extrabold tracking-[-0.06em]"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  {protecaoPrice}
                </span>
                <span className="pb-2 text-base" style={{ color: "var(--oa-text-muted)" }}>
                  {protecaoPeriod}
                </span>
              </div>

              <div
                className="mt-3 inline-flex items-center gap-2 text-sm font-bold"
                style={{ color: "var(--oa-amber)" }}
              >
                <SparkIcon />
                <span>7 dias grátis com cartão</span>
              </div>

              <div
                className="mt-5 rounded-xl border px-4 py-3 text-sm font-semibold"
                style={{
                  borderColor: "color-mix(in srgb, var(--oa-primary) 24%, transparent)",
                  background: "var(--oa-amber-soft)",
                  color: "var(--oa-amber)",
                }}
              >
                Cancele antes do 7º dia e não haverá cobrança.
              </div>

              <ul className="mt-7 space-y-4">
                {[
                  "Veja cedo onde está perdendo dinheiro.",
                  "Entenda o que pausar, ajustar ou continuar.",
                  "Comece com sinais reais antes de investir mais.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                      style={{
                        borderColor: "color-mix(in srgb, var(--oa-primary) 36%, transparent)",
                        background: "color-mix(in srgb, var(--oa-primary) 8%, transparent)",
                        color: "var(--oa-amber)",
                      }}
                    >
                      <CheckIcon />
                    </span>
                    <span
                      className="text-[15px] leading-relaxed"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-6 text-sm" style={{ color: "var(--oa-text-muted)" }}>
                Até 10 links ativos para acompanhar suas primeiras origens com clareza.
              </p>

              <form action="/api/billing/checkout-session" method="post" className="mt-8">
                <input type="hidden" name="plan" value="protecao" />
                <input type="hidden" name="bucket" value={protecaoSelection?.bucket ?? ""} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center rounded-xl px-6 py-4 text-base font-black transition-colors duration-200 hover:brightness-[1.03]"
                  style={{
                    background: "var(--oa-amber)",
                    color: "var(--oa-on-primary)",
                    boxShadow: "0 14px 30px rgba(0,0,0,0.24)",
                  }}
                >
                  Iniciar período de teste
                </button>
              </form>
            </article>

            <article
              className="rounded-[22px] border p-6 sm:p-7"
              style={{
                borderColor: "color-mix(in srgb, var(--oa-outline-variant) 62%, transparent)",
                background:
                  "linear-gradient(180deg, var(--oa-surface) 0%, var(--oa-surface-lowest) 100%)",
                boxShadow:
                  "0 18px 46px rgba(0,0,0,0.30), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 34%, transparent)",
              }}
            >
              <h2
                className="text-[1.85rem] font-extrabold tracking-[-0.04em]"
                style={{ color: "var(--oa-text-primary)" }}
              >
                Plano Lucro
              </h2>

              <p className="mt-2 text-base" style={{ color: "var(--oa-text-secondary)" }}>
                Para quem quer mais profundidade e mais controle para crescer.
              </p>

              <div className="mt-8 flex items-end gap-2">
                <span
                  className="text-5xl font-extrabold tracking-[-0.06em]"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  {lucroPrice}
                </span>
                <span className="pb-2 text-base" style={{ color: "var(--oa-text-muted)" }}>
                  {lucroPeriod}
                </span>
              </div>

              <p className="mt-5 text-sm font-medium" style={{ color: "var(--oa-text-muted)" }}>
                Inclui tudo do Proteção, além de uma camada mais profunda de leitura e proteção.
              </p>

              <ul className="mt-7 space-y-4">
                {[
                  "Encontre perdas que passam despercebidas.",
                  "Tome decisões com mais contexto e confiança.",
                  "Escale com mais controle sobre o que realmente funciona.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                      style={{ color: "var(--oa-on-surface-variant)" }}
                    >
                      <CheckIcon />
                    </span>
                    <span
                      className="text-[15px] leading-relaxed"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-6 text-sm" style={{ color: "var(--oa-text-muted)" }}>
                Até 30 links ativos, leituras mais profundas e prioridade no acompanhamento.
              </p>

              <form action="/api/billing/checkout-session" method="post" className="mt-8">
                <input type="hidden" name="plan" value="lucro" />
                <input type="hidden" name="bucket" value={lucroSelection?.bucket ?? ""} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center rounded-xl px-6 py-4 text-base font-bold transition-colors duration-200 hover:bg-[var(--oa-spotlight)]"
                  style={{
                    background: "var(--oa-surface-high)",
                    color: "var(--oa-text-primary)",
                  }}
                >
                  Escolher Lucro
                </button>
              </form>
            </article>
          </div>

          <div
            className="mt-10 grid gap-5 rounded-2xl px-4 py-5 text-center sm:grid-cols-3"
            style={{
              background: "color-mix(in srgb, var(--oa-surface-high) 28%, transparent)",
            }}
          >
            {[
              { icon: <ShieldIcon />, label: "Pagamento seguro" },
              { icon: <RefreshIcon />, label: "Cancele quando quiser" },
              { icon: <LockIcon />, label: "Dados criptografados" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center gap-2"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                <span
                  style={{
                    color: "color-mix(in srgb, var(--oa-on-surface-variant) 70%, transparent)",
                  }}
                >
                  {item.icon}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-[0.12em]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
