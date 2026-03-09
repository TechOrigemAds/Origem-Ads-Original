"use client";

import { useState } from "react";

type Locale = "pt" | "en";

type TermsCopy = {
  localeLabel: string;
  title: string;
  summary: string;
  planLine: string;
};

const TERMS_COPY: Record<Locale, TermsCopy> = {
  pt: {
    localeLabel: "PT",
    title: "Termos de Uso",
    summary: "Resumo comercial do plano Pro para clientes no Brasil.",
    planLine: "R$27/m\u00EAs Pro ilimitado. 14 dias gr\u00E1tis. Cancel anytime.",
  },
  en: {
    localeLabel: "EN",
    title: "Terms of Service",
    summary: "Commercial summary for the global Pro plan.",
    planLine: "USD$9/month Pro unlimited. 14-day free trial.",
  },
};

export default function LegalTermsContent() {
  const [locale, setLocale] = useState<Locale>("pt");
  const copy = TERMS_COPY[locale];

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 md:px-8">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-[0_16px_40px_rgba(0,0,0,0.35)]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{copy.title}</h1>

          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setLocale("pt")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                locale === "pt"
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
              aria-pressed={locale === "pt"}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                locale === "en"
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
              aria-pressed={locale === "en"}
            >
              EN
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-300">{copy.summary}</p>

        <section className="mt-6 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4">
          <p className="text-sm uppercase tracking-[0.08em] text-emerald-200">{copy.localeLabel}</p>
          <p className="mt-2 text-lg font-semibold text-emerald-100">{copy.planLine}</p>
        </section>
      </div>
    </main>
  );
}
