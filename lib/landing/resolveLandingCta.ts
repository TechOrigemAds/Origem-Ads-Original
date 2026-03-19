import type { LandingCtaIntent, LandingResolvedCta } from "@/lib/landing/types";

const STRIPE_CHECKOUT_LINKS = {
  protecao: "https://buy.stripe.com/9B628s7OV5oB8vheFFbZe01",
  lucro: "https://buy.stripe.com/dRmfZi4CJ4kx26T0OPbZe02",
} as const;

function getPlanHref(params: {
  plan: "protecao" | "lucro";
  source: "hero" | "proof" | "plans";
  isAuthenticated: boolean;
}) {
  const { plan, source, isAuthenticated } = params;

  if (isAuthenticated) {
    return `/billing/checkout?plan=${plan}&source=${source}`;
  }

  return STRIPE_CHECKOUT_LINKS[plan];
}

export function resolveLandingCta(params: {
  intent: LandingCtaIntent;
  context: { isAuthenticated: boolean };
}): LandingResolvedCta {
  const { intent, context } = params;

  switch (intent) {
    case "hero_primary": {
      const href = getPlanHref({
        plan: "protecao",
        source: "hero",
        isAuthenticated: context.isAuthenticated,
      });

      return {
        href,
        requiresAuthModal: false,
        trackEvents: "cta_clicked",
        trackSection: "hero",
        trackName: "hero_primary",
        trackEntryPoint: "hero-primary",
        trackSourceSection: "hero",
        trackTargetPath: href,
      };
    }

    case "proof_secondary": {
      const href = getPlanHref({
        plan: "protecao",
        source: "proof",
        isAuthenticated: context.isAuthenticated,
      });

      return {
        href,
        requiresAuthModal: false,
        trackEvents: "cta_clicked",
        trackSection: "proof",
        trackName: "proof_secondary",
        trackEntryPoint: "proof-inline",
        trackSourceSection: "proof",
        trackTargetPath: href,
      };
    }

    case "plan_protecao": {
      const href = getPlanHref({
        plan: "protecao",
        source: "plans",
        isAuthenticated: context.isAuthenticated,
      });

      return {
        href,
        requiresAuthModal: false,
        trackEvents: "plan_clicked",
        trackSection: "plans-grid",
        trackName: "plan_protecao",
        trackEntryPoint: "plans-protecao",
        trackSourceSection: "plans-grid",
        trackTargetPath: href,
      };
    }

    case "plan_lucro": {
      const href = getPlanHref({
        plan: "lucro",
        source: "plans",
        isAuthenticated: context.isAuthenticated,
      });

      return {
        href,
        requiresAuthModal: false,
        trackEvents: "plan_clicked",
        trackSection: "plans-grid",
        trackName: "plan_lucro",
        trackEntryPoint: "plans-lucro",
        trackSourceSection: "plans-grid",
        trackTargetPath: href,
      };
    }

    case "scale_contact": {
      return {
        href: "/contact",
        requiresAuthModal: false,
        trackEvents: "plan_clicked",
        trackSection: "plans-scale",
        trackName: "scale_contact",
        trackEntryPoint: "plans-scale",
        trackSourceSection: "plans-scale",
        trackTargetPath: "/contact",
      };
    }
  }

  throw new Error(`Unsupported landing CTA intent: ${intent}`);
}