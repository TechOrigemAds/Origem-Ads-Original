export type LandingCtaIntent =
  | "hero_primary"
  | "proof_secondary"
  | "plan_protecao"
  | "plan_lucro"
  | "scale_contact";

export type LandingResolvedCta = {
  href: string;
  requiresAuthModal: boolean;
  authMode?: "signup" | "login";
  authPlan?: "protecao" | "lucro";
  trackEvents: string;
  trackSection: string;
  trackName: string;
  trackEntryPoint: string;
  trackSourceSection: string;
  trackTargetPath: string;
};

export type LandingNavLink = {
  href: string;
  label: string;
};

export type LandingNavbarData = {
  links: LandingNavLink[];
  loginLabel: string;
  signupLabel: string;
};

export type LandingHeroPreviewItem = {
  label: string;
  value: string;
  description: string;
};

export type LandingHeroData = {
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryCtaLabel: string;
  microcopy: string;
  primaryCtaIntent: "hero_primary";
  previewItems: LandingHeroPreviewItem[];
};

export type LandingProofItem = {
  kind: "best" | "waste" | "action";
  title: string;
  body: string;
};

export type LandingProofData = {
  title: string;
  subtitle: string;
  items: LandingProofItem[];
  secondaryCtaLabel: string;
  secondaryCtaIntent: "proof_secondary";
};

export type LandingHowItWorksStep = {
  number: string;
  title: string;
};

export type LandingHowItWorksData = {
  title: string;
  steps: LandingHowItWorksStep[];
};

export type LandingPlanCardData = {
  id: "protecao" | "lucro";
  title: string;
  description: string;
  ctaLabel: string;
  ctaIntent: "plan_protecao" | "plan_lucro";
  priceLabel?: string;
  pricingPlanId?: "protecao" | "lucro";
  badge?: string;
  featured?: boolean;
  trialBadge?: string | null;
  finePrint?: string | null;
  bullets?: string[];
};

export type LandingPlansData = {
  title: string;
  subtitle: string;
  cards: LandingPlanCardData[];
};

export type LandingScaleData = {
  text: string;
  ctaLabel: string;
  ctaIntent: "scale_contact";
};

export type LandingExperience = {
  locale: "pt-BR" | "en" | "es";
  navbar: LandingNavbarData;
  hero: LandingHeroData;
  proof: LandingProofData;
  howItWorks: LandingHowItWorksData;
  plans: LandingPlansData;
  scale: LandingScaleData;
};