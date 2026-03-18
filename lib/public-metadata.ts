import type { Metadata } from "next";
import { getLandingCopy } from "@/lib/copy/landingCopy";
import type { SiteLocale } from "@/lib/locale";

function getOpenGraphLocale(locale: SiteLocale) {
  if (locale === "en") {
    return "en_US";
  }

  if (locale === "es") {
    return "es_ES";
  }

  return "pt_BR";
}

export function buildPublicMetadata(locale: SiteLocale): Metadata {
  const landingCopy = getLandingCopy(locale);
  const description = `${landingCopy.hero.title} ${landingCopy.hero.subtitle}`;

  return {
    title: "Origem Ads",
    description,
    openGraph: {
      title: "Origem Ads",
      description,
      locale: getOpenGraphLocale(locale),
      siteName: "Origem Ads",
      type: "website",
    },
    twitter: {
      title: "Origem Ads",
      description,
      card: "summary_large_image",
    },
  };
}
