import { DM_Sans, Syne } from "next/font/google";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ProductNav from "@/components/layout/ProductNav";
import "../landing-theme.css";
import { paywallCopy } from "@/lib/copy/paywallCopy";
import { resolveBillingSelection } from "@/lib/billingConfig";
import { evaluateOfficialFlowGateForCurrentTenant } from "@/lib/preview/preview-eligibility";
import { createClient } from "@/lib/supabase/server";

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

const FIB = {
  8: 8,
  13: 13,
  21: 21,
  34: 34,
  55: 55,
};

const PROTECAO_BULLETS = [
  "Veja cedo onde está perdendo dinheiro.",
  "Entenda o que pausar, ajustar ou continuar.",
  "Comece com sinais reais antes de investir mais.",
];

const LUCRO_BULLETS = [
  "Inclui tudo do Proteção.",
  "Encontre perdas que passam despercebidas.",
  "Tome decisões com mais contexto para crescer.",
];

const TRUST_ITEMS = [
  { key: "secure", label: "Pagamento seguro" },
  { key: "cancel", label: "Cancele quando quiser" },
  { key: "lock", label: "Dados criptografados" },
] as const;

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

function TrustIcon({ type }: { type: (typeof TRUST_ITEMS)[number]["key"] }) {
  if (type === "secure") return <ShieldIcon />;
  if (type === "cancel") return <RefreshIcon />;
  return <LockIcon />;
}

function normalizePeriod(period?: string) {
  return (period ?? "/mês").replace(/\s+/g, "");
}

type CheckoutStatus = "success" | "cancelled" | null;

type CheckoutModalState = {
  title: string;
  line1: string;
  line2: string;
  ctaLabel: string;
  ctaHref: string;
};

type SubscriptionConfirmationRow = {
  active?: boolean | null;
  plan?: string | null;
  stripe_subscription_id?: string | null;
  stripe_customer_id?: string | null;
  stripe_price_id?: string | null;
};

function readSingleQueryParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    const first = value[0];
    return typeof first === "string" && first.trim() ? first.trim() : null;
  }

  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  return null;
}

function normalizePlanLabel(plan: string | null | undefined): string | null {
  const normalized = (plan ?? "").trim().toLowerCase();

  if (!normalized) return null;
  if (normalized === "protecao" || normalized === "proteção" || normalized === "starter") {
    return "Proteção";
  }
  if (normalized === "lucro" || normalized === "pro") {
    return "Lucro";
  }

  return null;
}

function isRealStripeSubscriptionCandidate(row: SubscriptionConfirmationRow): boolean {
  const stripeSubscriptionId = (row.stripe_subscription_id ?? "").trim();
  const stripeCustomerId = (row.stripe_customer_id ?? "").trim();
  const stripePriceId = (row.stripe_price_id ?? "").trim();

  if (!stripeSubscriptionId.startsWith("sub_")) {
    return false;
  }

  if (
    stripeSubscriptionId.startsWith("sub_smoke_") ||
    stripeSubscriptionId.startsWith("internal_override:")
  ) {
    return false;
  }

  return Boolean(stripeCustomerId) && Boolean(stripePriceId);
}

export default async function PaywallPage({
  searchParams,
}: {
  searchParams?:
    | Record<string, string | string[] | undefined>
    | Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = await Promise.resolve(searchParams);
  const checkoutParam = readSingleQueryParam(resolvedSearchParams?.checkout)?.toLowerCase() ?? null;
  const checkoutStatus: CheckoutStatus =
    checkoutParam === "success" ? "success" : checkoutParam === "cancelled" ? "cancelled" : null;

  const flowGate = await evaluateOfficialFlowGateForCurrentTenant();

  if (flowGate.status === "unauthorized") {
    redirect("/login?next=%2Fpaywall");
  }

  if (flowGate.hasActiveSubscription && checkoutStatus !== "success") {
    redirect("/dashboard");
  }

  let hasConfirmedActiveSubscription = false;
  let activePlanLabel: string | null = null;

  if (checkoutStatus === "success" && flowGate.tenantId) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("subscriptions")
      .select(
        "active,plan,stripe_subscription_id,stripe_customer_id,stripe_price_id,updated_at"
      )
      .eq("tenant_id", flowGate.tenantId)
      .eq("active", true)
      .order("updated_at", { ascending: false })
      .limit(5);

    if (error) {
      console.error("[paywall] checkout_success_subscription_lookup_failed", {
        message: error.message,
        hasTenantId: Boolean(flowGate.tenantId),
      });
    } else {
      const rows = (data ?? []) as SubscriptionConfirmationRow[];
      const confirmedRow =
        rows.find((row) => isRealStripeSubscriptionCandidate(row)) ?? null;

      if (confirmedRow) {
        hasConfirmedActiveSubscription = true;
        activePlanLabel = normalizePlanLabel(confirmedRow.plan) ?? null;
      }
    }
  }

  const checkoutModal: CheckoutModalState | null =
    checkoutStatus === "cancelled"
      ? {
          title: "Checkout cancelado",
          line1: "Nenhuma cobrança foi concluída.",
          line2: "Você pode escolher um plano quando quiser.",
          ctaLabel: "Voltar aos planos",
          ctaHref: "/paywall",
        }
      : checkoutStatus === "success" && hasConfirmedActiveSubscription
        ? {
            title: "Teste iniciado",
            line1: activePlanLabel
              ? `Seu plano ${activePlanLabel} está ativo.`
              : "Seu plano está ativo.",
            line2: "Agora você já pode acompanhar suas campanhas com mais clareza.",
            ctaLabel: "Continuar",
            ctaHref: "/dashboard/tracking-links/new",
          }
        : checkoutStatus === "success"
          ? {
              title: "Plano em ativação",
              line1: "Seu acesso está sendo liberado com segurança.",
              line2: "Você não precisa pagar novamente.",
              ctaLabel: "Verificar acesso",
              ctaHref: "/paywall?checkout=success",
            }
          : null;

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

      <div className="relative z-10 px-4 pt-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1120px]">
          <ProductNav />

          <section
            className="rounded-[28px] border"
            style={{
              marginTop: FIB[13],
              padding: 28,
              borderColor: "color-mix(in srgb, var(--oa-outline-variant) 56%, transparent)",
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-high) 24%, transparent) 0%, color-mix(in srgb, var(--oa-surface) 84%, transparent) 100%)",
              boxShadow:
                "0 18px 42px rgba(0,0,0,0.18), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 18%, transparent)",
            }}
          >
            <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr] lg:items-end">
              <div className="max-w-[42rem]">
                <p
                  className="text-[11px] font-semibold uppercase tracking-[0.22em]"
                  style={{ color: "var(--oa-amber)" }}
                >
                  {copy.hero.eyebrow}
                </p>

                <h1
                  className="font-[var(--font-landing-display)] font-extrabold tracking-[-0.06em] text-balance"
                  style={{
                    marginTop: FIB[8],
                    maxWidth: "12ch",
                    fontSize: "clamp(2rem, 3.7vw, 3.1rem)",
                    lineHeight: 0.93,
                    color: "var(--oa-text-primary)",
                  }}
                >
                  Desbloqueie a visão completa
                </h1>

                <p
                  className="text-sm sm:text-[15px]"
                  style={{
                    marginTop: 12,
                    maxWidth: "38ch",
                    lineHeight: 1.5,
                    color: "var(--oa-text-secondary)",
                  }}
                >
                  Você já viu um sinal real. Agora acompanhe com mais clareza o
                  que proteger, ajustar e escalar.
                </p>
              </div>

              <div className="flex flex-col gap-3 lg:items-end">
                <div
                  className="w-full max-w-[21rem] rounded-[21px] border"
                  style={{
                    padding: 18,
                    borderColor:
                      "color-mix(in srgb, var(--oa-outline-variant) 36%, transparent)",
                    background:
                      "color-mix(in srgb, var(--oa-surface-high) 10%, transparent)",
                  }}
                >
                  <p
                    className="text-[10px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: "var(--oa-amber)" }}
                  >
                    Próximo passo
                  </p>

                  <p
                    style={{
                      marginTop: FIB[8],
                      fontSize: 14,
                      lineHeight: 1.5,
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    Validar suas campanhas com mais contexto e continuar o
                    acompanhamento das suas origens.
                  </p>
                </div>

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

          {checkoutModal ? (
            <section
              className="fixed left-1/2 top-4 z-[120] w-[calc(100%-1.5rem)] max-w-[30rem] -translate-x-1/2 rounded-[21px] border md:left-auto md:right-6 md:top-6 md:w-full md:translate-x-0"
              style={{
                padding: 21,
                borderColor:
                  "color-mix(in srgb, var(--oa-outline-variant) 58%, transparent)",
                background:
                  "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-high) 18%, transparent) 0%, color-mix(in srgb, var(--oa-surface) 88%, transparent) 100%)",
                boxShadow:
                  "0 22px 52px rgba(0,0,0,0.38), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 18%, transparent)",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="max-w-2xl pr-2">
                  <h2
                    className="font-[var(--font-landing-display)] font-extrabold tracking-[-0.03em]"
                    style={{ fontSize: "clamp(1.35rem, 2.5vw, 1.85rem)" }}
                  >
                    {checkoutModal.title}
                  </h2>
                  <p
                    style={{
                      marginTop: 8,
                      fontSize: 15,
                      lineHeight: 1.5,
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    {checkoutModal.line1}
                  </p>
                  <p
                    style={{
                      marginTop: 4,
                      fontSize: 15,
                      lineHeight: 1.5,
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    {checkoutModal.line2}
                  </p>
                </div>

                <Link
                  href="/paywall"
                  aria-label="Fechar aviso"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-semibold leading-none transition-colors hover:brightness-[1.08]"
                  style={{
                    background:
                      "color-mix(in srgb, var(--oa-surface-high) 22%, transparent)",
                    color: "var(--oa-text-secondary)",
                  }}
                >
                  ×
                </Link>
              </div>

              <div className="mt-4">
                <Link
                  href={checkoutModal.ctaHref}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[13px] px-5 text-sm font-bold transition-colors hover:brightness-[1.03] sm:w-auto"
                  style={{
                    background: "var(--oa-amber)",
                    color: "var(--oa-on-primary)",
                    boxShadow: "0 10px 24px rgba(0,0,0,0.2)",
                  }}
                >
                  {checkoutModal.ctaLabel}
                </Link>
              </div>
            </section>
          ) : null}

          <section
            className="pb-12 pt-0 lg:pb-14"
            style={{ marginTop: 12 }}
          >
            <div className="grid gap-5 lg:grid-cols-[1.34fr_1fr] lg:items-stretch">
              <article
                className="relative flex h-full flex-col overflow-visible rounded-[24px] border"
                style={{
                  padding: FIB[34],
                  borderColor:
                    "color-mix(in srgb, var(--oa-primary) 40%, var(--oa-outline-variant) 60%)",
                  background:
                    "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-high) 66%, var(--oa-surface) 34%) 0%, var(--oa-surface) 100%)",
                  boxShadow:
                    "0 24px 64px rgba(0,0,0,0.34), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 32%, transparent)",
                }}
              >
                <div
                  className="absolute top-0 rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.18em]"
                  style={{
                    left: FIB[34],
                    transform: "translateY(-50%)",
                    background: "var(--oa-amber)",
                    color: "var(--oa-on-primary)",
                    boxShadow: "0 8px 20px rgba(0,0,0,0.24)",
                  }}
                >
                  Mais escolhido
                </div>

                <div>
                  <h2
                    className="font-[var(--font-landing-display)] font-extrabold tracking-[-0.05em]"
                    style={{
                      fontSize: "clamp(2.35rem, 4vw, 3.55rem)",
                      lineHeight: 0.92,
                      color: "var(--oa-amber)",
                    }}
                  >
                    Proteção
                  </h2>

                  <p
                    style={{
                      marginTop: FIB[8],
                      fontSize: 17,
                      lineHeight: 1.45,
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    A escolha natural para começar com segurança.
                  </p>

                  <div
                    className="flex items-end gap-2"
                    style={{ marginTop: FIB[21] }}
                  >
                    <span
                      className="font-[var(--font-landing-display)] font-extrabold tracking-[-0.065em]"
                      style={{
                        fontSize: "clamp(3.15rem, 5.8vw, 4.95rem)",
                        lineHeight: 0.88,
                        color: "var(--oa-text-primary)",
                      }}
                    >
                      {protecaoPrice}
                    </span>
                    <span
                      style={{
                        paddingBottom: FIB[8],
                        fontSize: 17,
                        color: "var(--oa-text-muted)",
                      }}
                    >
                      {protecaoPeriod}
                    </span>
                  </div>

                  <div
                    className="inline-flex items-center gap-2 text-sm font-bold"
                    style={{
                      marginTop: FIB[13],
                      color: "var(--oa-amber)",
                    }}
                  >
                    <SparkIcon />
                    <span>7 dias grátis para validar suas campanhas</span>
                  </div>

                  <ul
                    className="grid gap-3 lg:grid-cols-2"
                    style={{ marginTop: FIB[21] }}
                  >
                    {PROTECAO_BULLETS.map((item) => (
                      <li key={item} className="flex items-start gap-3">
                        <span
                          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                          style={{
                            borderColor:
                              "color-mix(in srgb, var(--oa-primary) 36%, transparent)",
                            background:
                              "color-mix(in srgb, var(--oa-primary) 8%, transparent)",
                            color: "var(--oa-amber)",
                          }}
                        >
                          <CheckIcon />
                        </span>
                        <span
                          style={{
                            fontSize: 15,
                            lineHeight: 1.5,
                            color: "var(--oa-text-primary)",
                          }}
                        >
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={{ marginTop: FIB[34] }}>
                  <form action="/api/billing/checkout-session" method="post">
                    <input type="hidden" name="plan" value="protecao" />
                    <input
                      type="hidden"
                      name="bucket"
                      value={protecaoSelection?.bucket ?? ""}
                    />
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center rounded-[13px] text-base font-black transition-colors duration-200 hover:brightness-[1.03]"
                      style={{
                        minHeight: FIB[55],
                        paddingInline: FIB[34],
                        background: "var(--oa-amber)",
                        color: "var(--oa-on-primary)",
                        boxShadow: "0 14px 30px rgba(0,0,0,0.24)",
                      }}
                    >
                      Iniciar período de teste
                    </button>
                  </form>

                  <p
                    className="text-center"
                    style={{
                      marginTop: FIB[8],
                      fontSize: 12,
                      lineHeight: 1.5,
                      color: "var(--oa-text-muted)",
                    }}
                  >
                    Requer cartão de crédito. Cancele facilmente antes do 7º dia
                    e não haverá cobrança.
                  </p>
                </div>
              </article>

              <article
                className="flex h-full flex-col rounded-[21px] border"
                style={{
                  padding: FIB[34],
                  borderColor:
                    "color-mix(in srgb, var(--oa-outline-variant) 58%, transparent)",
                  background:
                    "linear-gradient(180deg, var(--oa-surface) 0%, var(--oa-surface-lowest) 100%)",
                  boxShadow:
                    "0 16px 40px rgba(0,0,0,0.28), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 24%, transparent)",
                }}
              >
                <div>
                  <h2
                    className="font-[var(--font-landing-display)] font-extrabold tracking-[-0.045em]"
                    style={{
                      fontSize: "clamp(1.9rem, 2.4vw, 2.65rem)",
                      lineHeight: 0.96,
                      color: "var(--oa-text-primary)",
                    }}
                  >
                    Lucro
                  </h2>

                  <p
                    style={{
                      marginTop: FIB[8],
                      fontSize: 16,
                      lineHeight: 1.5,
                      color: "var(--oa-text-secondary)",
                    }}
                  >
                    Para quem quer mais profundidade para crescer.
                  </p>

                  <div
                    className="flex items-end gap-2"
                    style={{ marginTop: FIB[21] }}
                  >
                    <span
                      className="font-[var(--font-landing-display)] font-extrabold tracking-[-0.06em]"
                      style={{
                        fontSize: "clamp(2.8rem, 4.8vw, 4.2rem)",
                        lineHeight: 0.9,
                        color: "var(--oa-text-primary)",
                      }}
                    >
                      {lucroPrice}
                    </span>
                    <span
                      style={{
                        paddingBottom: FIB[8],
                        fontSize: 16,
                        color: "var(--oa-text-muted)",
                      }}
                    >
                      {lucroPeriod}
                    </span>
                  </div>

                  <p
                    style={{
                      marginTop: FIB[13],
                      fontSize: 14,
                      lineHeight: 1.55,
                      color: "var(--oa-text-muted)",
                    }}
                  >
                    Inclui tudo do Proteção, além de uma camada mais profunda de
                    leitura e proteção.
                  </p>

                  <ul className="flex flex-col gap-3" style={{ marginTop: FIB[21] }}>
                    {LUCRO_BULLETS.map((item) => (
                      <li key={item} className="flex items-start gap-3">
                        <span
                          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                          style={{ color: "var(--oa-on-surface-variant)" }}
                        >
                          <CheckIcon />
                        </span>
                        <span
                          style={{
                            fontSize: 15,
                            lineHeight: 1.55,
                            color: "var(--oa-text-primary)",
                          }}
                        >
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={{ marginTop: FIB[34] }}>
                  <form action="/api/billing/checkout-session" method="post">
                    <input type="hidden" name="plan" value="lucro" />
                    <input
                      type="hidden"
                      name="bucket"
                      value={lucroSelection?.bucket ?? ""}
                    />
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center rounded-[13px] text-base font-bold transition-colors duration-200 hover:bg-[var(--oa-spotlight)]"
                      style={{
                        minHeight: FIB[55],
                        paddingInline: FIB[34],
                        background: "var(--oa-surface-high)",
                        color: "var(--oa-text-primary)",
                      }}
                    >
                      Escolher Lucro
                    </button>
                  </form>
                </div>
              </article>
            </div>

            <div
              className="mx-auto flex max-w-2xl flex-wrap justify-center gap-5 rounded-[18px] border"
              style={{
                marginTop: FIB[21],
                paddingInline: FIB[21],
                paddingBlock: FIB[13],
                borderColor:
                  "color-mix(in srgb, var(--oa-outline-variant) 42%, transparent)",
                background:
                  "color-mix(in srgb, var(--oa-surface-high) 10%, transparent)",
              }}
            >
              {TRUST_ITEMS.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center gap-2"
                  style={{ color: "var(--oa-text-secondary)" }}
                >
                  <span
                    style={{
                      color:
                        "color-mix(in srgb, var(--oa-on-surface-variant) 60%, transparent)",
                    }}
                  >
                    <TrustIcon type={item.key} />
                  </span>
                  <span
                    className="font-medium uppercase tracking-[0.1em]"
                    style={{ fontSize: 11 }}
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="text-center" style={{ marginTop: FIB[34] }}>
              <Link
                href="/preview"
                className="inline-flex items-center gap-2 text-sm font-medium transition-colors hover:text-[var(--oa-text-primary)]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
                  <path
                    d="M19 12H5M12 19l-7-7 7-7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Voltar para a primeira leitura
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
