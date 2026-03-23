import type { DashboardLocale } from "@/lib/dashboard/dashboardCopy";

const localeMap: Record<DashboardLocale, string> = {
  pt: "pt-BR",
  en: "en-US",
  es: "es-ES",
};

export function formatCurrency(value: number, locale: DashboardLocale = "pt") {
  return new Intl.NumberFormat(localeMap[locale], {
    style: "currency",
    currency: locale === "en" ? "USD" : "BRL",
    minimumFractionDigits: 2,
  }).format(Number(value ?? 0));
}

export function formatPercent(value: number, locale: DashboardLocale = "pt") {
  return new Intl.NumberFormat(localeMap[locale], {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.min(1, Number(value ?? 0))));
}

export function formatRoas(value: number, locale: DashboardLocale = "pt") {
  return `${new Intl.NumberFormat(localeMap[locale], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0))}x`;
}
