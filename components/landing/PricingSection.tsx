"use client";

import { useEffect, useRef } from "react";
import Reveal from "@/components/landing/Reveal";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";
import { trackMarketingEvent } from "@/lib/landing/marketingTracking";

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

function parsePriceValue(price?: string): number | null {
  if (!price) return null;

  const normalized = price
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export default function PricingSection() {
  const pricingPresentation = getPricingPresentation();
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasTrackedPricingViewRef = useRef(false);

  const protecaoPlan = (pricingPresentation.plans ?? []).find(
    (plan) => plan.id === "protecao",
  );
  const lucroPlan = (pricingPresentation.plans ?? []).find(
    (plan) => plan.id === "lucro",
  );

  const protecaoPrice = protecaoPlan?.price ?? "R$197";
  const lucroPrice = lucroPlan?.price ?? "R$397";

  const protecaoPeriod = normalizePeriod(protecaoPlan?.period);
  const lucroPeriod = normalizePeriod(lucroPlan?.period);

  const protecaoValue = parsePriceValue(protecaoPrice);
  const lucroValue = parsePriceValue(lucroPrice);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || hasTrackedPricingViewRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || hasTrackedPricingViewRef.current) return;

        hasTrackedPricingViewRef.current = true;

        trackMarketingEvent({
          event: "oa_pricing_view",
          page_type: "landing",
          plan_id: null,
          plan_name: null,
          value: null,
          currency: "BRL",
          section_id: "pricing",
          interaction_key: "landing:pricing:view",
        });

        observer.disconnect();
      },
      {
        threshold: 0.35,
      },
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
    };
  }, []);

  function handleSelectPlan(
    planId: "protecao" | "lucro",
    planName: string,
    value: number | null,
  ) {
    trackMarketingEvent({
      event: "oa_select_plan",
      page_type: "landing",
      plan_id: planId,
      plan_name: planName,
      value,
      currency: "BRL",
      section_id: "pricing",
      interaction_key: `landing:pricing:${planId}:select`,
    });
  }

  return (
    <section
      id="planos"
      ref={sectionRef}
      className="relative scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      style={{ background: "var(--oa-surface-low)" }}
    >
      <div className="mx-auto max-w-[1120px]">
        <Reveal>
          <div className="mx-auto max-w-[760px] text-center">
            <h2
              className="font-[var(--font-landing-display)] text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl lg:text-[3.5rem]"
              style={{ color: "var(--oa-text-primary)" }}
            >
              Escolha seu plano
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-[1fr_0.96fr]">
          <Reveal className="h-full">
            <article
              className="relative flex h-full flex-col overflow-visible rounded-[22px] border p-7 sm:p-8"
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

              <h3
                className="text-[2rem] font-extrabold tracking-[-0.04em]"
                style={{ color: "var(--oa-amber)" }}
              >
                Plano Proteção
              </h3>

              <p
                className="mt-2 text-base"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                Ideal para começar
              </p>

              <div className="mt-8 flex items-end gap-2">
                <span
                  className="text-5xl font-extrabold tracking-[-0.06em]"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  {protecaoPrice}
                </span>
                <span
                  className="pb-2 text-base"
                  style={{ color: "var(--oa-text-muted)" }}
                >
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
                  borderColor:
                    "color-mix(in srgb, var(--oa-primary) 24%, transparent)",
                  background: "var(--oa-amber-soft)",
                  color: "var(--oa-amber)",
                }}
              >
                Cancele antes do 7º dia e não haverá cobrança.
              </div>

              <ul className="mt-7 space-y-4">
                {[
                  "7 dias grátis",
                  "Até 10 links ativos",
                  "Veja cedo o que está queimando dinheiro",
                  "Saiba o que pausar, ajustar ou escalar",
                ].map((item) => (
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
                      className="text-[15px] leading-relaxed"
                      style={{ color: "var(--oa-text-primary)" }}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-9">
                <button
                  type="button"
                  data-auth-open="signup"
                  data-auth-plan="protecao"
                  data-auth-source="pricing-protecao"
                  onClick={() =>
                    handleSelectPlan(
                      "protecao",
                      "Plano Proteção",
                      protecaoValue,
                    )
                  }
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl px-6 py-4 text-base font-black transition-colors transition-transform duration-150 hover:brightness-[1.03] active:scale-[0.99]"
                  style={{
                    background: "var(--oa-amber)",
                    color: "var(--oa-on-primary)",
                    boxShadow: "0 14px 30px rgba(0,0,0,0.24)",
                  }}
                >
                  Iniciar período de teste
                </button>
              </div>
            </article>
          </Reveal>

          <Reveal delayMs={100} className="h-full">
            <article
              className="flex h-full flex-col rounded-[22px] border p-7 sm:p-8"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--oa-outline-variant) 62%, transparent)",
                background:
                  "linear-gradient(180deg, var(--oa-surface) 0%, var(--oa-surface-lowest) 100%)",
                boxShadow:
                  "0 18px 46px rgba(0,0,0,0.30), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 34%, transparent)",
              }}
            >
              <h3
                className="text-[2rem] font-extrabold tracking-[-0.04em]"
                style={{ color: "var(--oa-text-primary)" }}
              >
                Plano Lucro
              </h3>

              <p
                className="mt-2 text-base"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                Pra quem quer escalar com mais controle
              </p>

              <div className="mt-8 flex items-end gap-2">
                <span
                  className="text-5xl font-extrabold tracking-[-0.06em]"
                  style={{ color: "var(--oa-text-primary)" }}
                >
                  {lucroPrice}
                </span>
                <span
                  className="pb-2 text-base"
                  style={{ color: "var(--oa-text-muted)" }}
                >
                  {lucroPeriod}
                </span>
              </div>

              <ul className="mt-9 space-y-5">
                {[
                  "Tudo do plano Proteção, mais:",
                  "Até 30 links ativos",
                  "Encontre perdas escondidas",
                  "Suporte prioritário",
                  "Leituras mais profundas de decisão",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                      style={{
                        color: "var(--oa-on-surface-variant)",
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

              <div className="mt-auto pt-9">
                <button
                  type="button"
                  data-auth-open="signup"
                  data-auth-plan="lucro"
                  data-auth-source="pricing-lucro"
                  onClick={() =>
                    handleSelectPlan("lucro", "Plano Lucro", lucroValue)
                  }
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl px-6 py-4 text-base font-bold transition-colors transition-transform duration-150 hover:bg-[var(--oa-spotlight)] active:scale-[0.99]"
                  style={{
                    background: "var(--oa-surface-high)",
                    color: "var(--oa-text-primary)",
                  }}
                >
                  Escolher Lucro
                </button>
              </div>
            </article>
          </Reveal>
        </div>

        <div
          className="mt-12 grid gap-5 rounded-2xl px-4 py-7 text-center sm:grid-cols-3 sm:px-7"
          style={{
            background:
              "color-mix(in srgb, var(--oa-surface-high) 56%, transparent)",
            border: "1px solid color-mix(in srgb, var(--oa-outline-variant) 42%, transparent)",
          }}
        >
          {[
            { icon: <ShieldIcon />, label: "Pagamento seguro" },
            { icon: <RefreshIcon />, label: "Cancele quando quiser" },
            { icon: <LockIcon />, label: "Dados criptografados" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex flex-col items-center gap-3"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border [&>svg]:h-[18px] [&>svg]:w-[18px]"
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--oa-outline-variant) 54%, transparent)",
                  background:
                    "color-mix(in srgb, var(--oa-surface-high) 64%, transparent)",
                  color:
                    "color-mix(in srgb, var(--oa-on-surface-variant) 70%, transparent)",
                }}
              >
                {item.icon}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
