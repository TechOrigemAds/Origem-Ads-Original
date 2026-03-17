import { normalizePlan, type SupportedPlan, type SurfacePlan } from "@/lib/auth-redirect";

export type CommercialBucket = "br" | "emerging" | "us" | "eu";
export type CommercialPlan = SurfacePlan;
export type PaidCommercialPlan = Exclude<CommercialPlan, "diagnostico">;

type RequestHeadersLike = Pick<Headers, "get">;

export type BillingPlanMeta = {
  id: CommercialPlan;
  label: string;
  legacyPlanId: SupportedPlan | null;
  isPaid: boolean;
};

export type BillingBucketPlan = {
  displayPrice: string;
  priceId: string | null;
};

export type BillingBucketConfig = {
  label: string;
  plans: Record<CommercialPlan, BillingBucketPlan>;
};

const REGION_COUNTRY_GROUPS: Record<Exclude<CommercialBucket, "emerging">, Set<string>> = {
  br: new Set(["BR"]),
  us: new Set(["US", "CA", "AU", "NZ", "SG"]),
  eu: new Set([
    "AT",
    "BE",
    "BG",
    "CH",
    "CY",
    "CZ",
    "DE",
    "DK",
    "EE",
    "ES",
    "FI",
    "FR",
    "GB",
    "GR",
    "HR",
    "HU",
    "IE",
    "IS",
    "IT",
    "LT",
    "LU",
    "LV",
    "MT",
    "NL",
    "NO",
    "PL",
    "PT",
    "RO",
    "SE",
    "SI",
    "SK",
  ]),
};

export const BILLING_PLAN_META: Record<CommercialPlan, BillingPlanMeta> = {
  diagnostico: {
    id: "diagnostico",
    label: "Diagnóstico",
    legacyPlanId: null,
    isPaid: false,
  },
  protecao: {
    id: "protecao",
    label: "Proteção",
    legacyPlanId: "starter",
    isPaid: true,
  },
  lucro: {
    id: "lucro",
    label: "Lucro",
    legacyPlanId: "pro",
    isPaid: true,
  },
};

export const BILLING_BUCKET_CONFIG: Record<CommercialBucket, BillingBucketConfig> = {
  br: {
    label: "Brasil",
    plans: {
      diagnostico: {
        displayPrice: "R$297",
        priceId: null,
      },
      protecao: {
        displayPrice: "R$197/mês",
        priceId: "br_protecao",
      },
      lucro: {
        displayPrice: "R$397/mês",
        priceId: "br_lucro",
      },
    },
  },
  emerging: {
    label: "Países emergentes",
    plans: {
      diagnostico: {
        displayPrice: "$59",
        priceId: null,
      },
      protecao: {
        displayPrice: "$39/mo",
        priceId: "emerging_protecao",
      },
      lucro: {
        displayPrice: "$69/mo",
        priceId: "emerging_lucro",
      },
    },
  },
  us: {
    label: "Estados Unidos",
    plans: {
      diagnostico: {
        displayPrice: "$79",
        priceId: null,
      },
      protecao: {
        displayPrice: "$59/mo",
        priceId: "us_protecao",
      },
      lucro: {
        displayPrice: "$119/mo",
        priceId: "us_lucro",
      },
    },
  },
  eu: {
    label: "Europa",
    plans: {
      diagnostico: {
        displayPrice: "EUR79",
        priceId: null,
      },
      protecao: {
        displayPrice: "EUR55/mo",
        priceId: "eu_protecao",
      },
      lucro: {
        displayPrice: "EUR109/mo",
        priceId: "eu_lucro",
      },
    },
  },
};

export function resolveCommercialPlan(value: string | null | undefined): CommercialPlan | null {
  return normalizePlan(value);
}

export function getBillingPlanMeta(value: string | null | undefined): BillingPlanMeta | null {
  const plan = resolveCommercialPlan(value);

  if (!plan) {
    return null;
  }

  return BILLING_PLAN_META[plan];
}

export function isPaidCommercialPlan(value: string | null | undefined): value is PaidCommercialPlan {
  const plan = resolveCommercialPlan(value);

  return plan === "protecao" || plan === "lucro";
}

export function getCommercialRequestContext(requestHeaders: RequestHeadersLike) {
  return {
    countryCode:
      requestHeaders.get("x-vercel-ip-country") ??
      requestHeaders.get("cf-ipcountry") ??
      requestHeaders.get("x-country-code"),
    acceptLanguage: requestHeaders.get("accept-language"),
  };
}

export function detectCommercialBucket(params: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): CommercialBucket {
  const normalizedCountryCode = params.countryCode?.trim().toUpperCase();

  if (normalizedCountryCode) {
    if (REGION_COUNTRY_GROUPS.br.has(normalizedCountryCode)) {
      return "br";
    }

    if (REGION_COUNTRY_GROUPS.us.has(normalizedCountryCode)) {
      return "us";
    }

    if (REGION_COUNTRY_GROUPS.eu.has(normalizedCountryCode)) {
      return "eu";
    }

    return "emerging";
  }

  const normalizedLanguage = params.acceptLanguage?.toLowerCase() ?? "";

  if (normalizedLanguage.includes("pt-br")) {
    return "br";
  }

  if (normalizedLanguage.includes("en-us")) {
    return "us";
  }

  if (
    normalizedLanguage.includes("pt-pt") ||
    normalizedLanguage.includes("en-gb") ||
    normalizedLanguage.includes("de") ||
    normalizedLanguage.includes("fr") ||
    normalizedLanguage.includes("it") ||
    normalizedLanguage.includes("nl") ||
    normalizedLanguage.includes("es-es")
  ) {
    return "eu";
  }

  if (normalizedLanguage.startsWith("en")) {
    return "us";
  }

  if (normalizedLanguage.startsWith("es")) {
    return "emerging";
  }

  return "br";
}

export function resolveCommercialBucketFromHeaders(requestHeaders: RequestHeadersLike): CommercialBucket {
  return detectCommercialBucket(getCommercialRequestContext(requestHeaders));
}

export function resolveBillingPriceId(params: {
  plan: string | null | undefined;
  bucket: CommercialBucket;
}): string | null {
  const plan = resolveCommercialPlan(params.plan);

  if (!plan) {
    return null;
  }

  return BILLING_BUCKET_CONFIG[params.bucket].plans[plan].priceId;
}

export function resolveBillingDisplayPrice(params: {
  plan: string | null | undefined;
  bucket: CommercialBucket;
}): string | null {
  const plan = resolveCommercialPlan(params.plan);

  if (!plan) {
    return null;
  }

  return BILLING_BUCKET_CONFIG[params.bucket].plans[plan].displayPrice;
}

export function resolveBillingSelection(params: {
  plan: string | null | undefined;
  countryCode?: string | null;
  acceptLanguage?: string | null;
}) {
  const plan = resolveCommercialPlan(params.plan);

  if (!plan) {
    return null;
  }

  const bucket = detectCommercialBucket({
    countryCode: params.countryCode,
    acceptLanguage: params.acceptLanguage,
  });

  return {
    bucket,
    plan,
    legacyPlanId: BILLING_PLAN_META[plan].legacyPlanId,
    displayPrice: BILLING_BUCKET_CONFIG[bucket].plans[plan].displayPrice,
    priceId: BILLING_BUCKET_CONFIG[bucket].plans[plan].priceId,
  };
}
