import type { SurfacePlan } from "@/lib/auth-redirect";
import {
  BILLING_BUCKET_CONFIG,
  detectCommercialBucket,
  type CommercialBucket,
  type CommercialPlan,
} from "@/lib/billingConfig";

export type AuthModeKey = "login" | "signup";

type AuthModeCopy = {
  tabLabel: string;
  pageHeading: string;
  pageBody: string;
  modalHeading: string;
  modalBody: string;
  helper: string | null;
  footerPrompt: string;
  footerAction: string;
  submitLabel: string;
};

export type PricingRegion = CommercialBucket;
export type PricingPlanId = CommercialPlan;

export type PricingPlanView = {
  id: PricingPlanId;
  name: string;
  role: string;
  description: string;
  gain: string;
  price: string;
  period: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  href: string;
  ctaLabel: string;
  className: string;
};

export type PricingPresentation = {
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    valueStatement: string;
  };
  landing: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cardTitle: string;
    cardSubtitle: string;
    bullets: string[];
    ctaLabel: string;
  };
  plans: PricingPlanView[];
  shortcuts: {
    eyebrow: string;
    title: string;
    subtitle: string;
    signupCtaLabel: string;
    dashboardCtaLabel: string;
    helpCtaLabel: string;
  };
  region: PricingRegion;
};

type RegionPricing = {
  label: string;
  prices: Record<PricingPlanId, string>;
};

const PRICING_PERIOD = "/ month";

export const sharedCopy = {
  brand: {
    name: "Origem Ads",
    subtitle: "See what deserves attention",
  },
  navigation: {
    dashboard: "Dashboard",
    activation: "Activation",
    integrations: "Integrations",
    whatsappLinks: "WhatsApp Links",
    radar: "Readings",
    help: "Help",
    plans: "Plans",
    account: "Account",
  },
  actions: {
    connect: "Connect",
    continue: "Continue",
    back: "Back",
    nextStep: "Next step",
    whatNow: "What to do now",
    openDashboard: "Open dashboard",
    openHelp: "Open help",
    continueActivation: "Continue activation",
    openOnboarding: "Open first reading",
  },
  decisions: {
    scale: "Increase",
    adjust: "Adjust",
    stop: "Stop",
    watch: "Watch",
  },
  metrics: {
    salesFound: "Sales found",
    estimatedProfit: "Estimated profit",
  },
} as const;

export const navigationCopy = {
  brandLabel: sharedCopy.brand.name,
  brandSubtitle: sharedCopy.brand.subtitle,
  primaryNav: {
    dashboard: sharedCopy.navigation.dashboard,
    integrations: sharedCopy.navigation.integrations,
    activation: sharedCopy.navigation.activation,
    help: sharedCopy.navigation.help,
  },
  secondaryNav: {
    plans: sharedCopy.navigation.plans,
  },
  helpQuickLinks: {
    dashboard: {
      label: "Open dashboard",
      description: "Open the dashboard to review what deserves attention now.",
    },
    integrations: {
      label: "Open integrations",
      description: "Connect Meta or Google when you need to refresh your reading.",
    },
    metaFallback: {
      label: "Review Meta connections",
      description: "Use this screen to check connected accounts or reconnect Meta.",
    },
    activation: {
      label: "Continue activation",
      description: "Go back to activation if a step is still missing before the first reading.",
    },
    onboarding: {
      label: "Open first reading",
      description: "Open your first reading to review the account's first signal.",
    },
    plans: {
      label: "View plans",
      description: "View plans when you want to compare what changes in the full view.",
    },
  },
  helpTopics: [
    {
      title: "Where to start",
      description:
        "If your account has not opened the first reading yet, start in Activation and connect your campaigns.",
    },
    {
      title: "If the connection gets stuck",
      description:
        "Integrations helps you connect sources and confirm whether the account shows as connected.",
    },
    {
      title: "If the reading gets stuck",
      description:
        "Preview shows the first signal. Dashboard goes deeper into what deserves attention.",
    },
  ],
} as const;

export const footerCopy = {
  copyright: "© 2026 Origem Ads. All rights reserved.",
  links: {
    pricing: "Plans",
    login: "Sign in",
    help: "Help",
  },
} as const;

export const landingCopy = {
  navbar: {
    links: [
      { href: "#como-funciona", label: "How it works" },
      { href: "#precos", label: "Plans" },
    ],
    loginLabel: "Sign in",
    signupLabel: "Start guided diagnosis",
  },
  hero: {
    eyebrow: "For people who advertise and sell on WhatsApp",
    titleLines: [
      "See which ads",
      "actually bring customers",
      "on WhatsApp.",
    ],
    subtitle:
      "In a few minutes, understand where to invest more, where to stop, and what to adjust first.",
    primaryCtaLabel: "Start guided diagnosis",
    supportingNote: "A first signal in minutes. No technical report required.",
  },
  product: {
    eyebrow: "The problem is not a lack of data",
    titleLines: ["A click is not a customer.", "A chat is not profit."],
    subtitle:
      "What matters is knowing which ads actually bring customers and which only look good in the report.",
    cards: [
      {
        id: "clientes",
        title: "Volume is not the answer",
        description: "A campaign can attract attention and still fail to bring customers.",
      },
      {
        id: "desperdicio",
        title: "Meta Ads does not show the whole picture alone",
        description: "Clicks, chats, and sales do not tell the same story.",
      },
      {
        id: "revisao",
        title: "Good decisions start with the right signal",
        description: "You need to see where to stop, adjust, increase, or simply watch.",
      },
    ],
  },
  valueProof: {
    eyebrow: "Value proof",
    title: "A useful signal changes the decision.",
    subtitle:
      "The ad that gets the most attention is not always the one that helps you sell.",
    leadingCard: {
      eyebrow: "Looks good",
      title: "It gets attention, but barely turns into conversation.",
      body: "When an ad pulls clicks but does not move the customer closer, money starts to leak without looking obvious.",
      metricLabel: "Visible signal",
      metricValue: "Many clicks",
      footnote: "Looks busy. Does not bring an answer.",
    },
    supportingCard: {
      eyebrow: "Worth more attention",
      title: "It gets fewer clicks, but brings qualified conversation.",
      body: "Sometimes the less flashy ad is the one that moves real sales closer.",
      metricLabel: "Useful signal",
      metricValue: "More right conversations",
      footnote: "Less vanity. More direction.",
    },
    decisions: {
      eyebrow: "What to do now",
      title: "The system shows the next move without drag.",
      items: [
        { label: "Stop", description: "when the ad only burns budget" },
        { label: "Adjust", description: "when there is a signal but the response is still weak" },
        { label: "Increase", description: "when the ad really brings customers" },
        { label: "Watch", description: "when it is worth monitoring before changing anything" },
      ],
    },
  },
  howItWorks: {
    eyebrow: "How it works",
    titleLines: ["Connect. See.", "Decide."],
    steps: [
      {
        id: "step1",
        num: "01",
        title: "Connect your campaigns",
        desc: "Connect the basics to open a useful first diagnosis.",
      },
      {
        id: "step2",
        num: "02",
        title: "Get the first signal",
        desc: "See what is helping and what deserves review.",
      },
      {
        id: "step3",
        num: "03",
        title: "See where to act first",
        desc: "Understand what to stop, adjust, increase, or simply watch.",
      },
    ],
  },
  finalCta: {
    titleLines: ["See which ads really", "bring customers on WhatsApp."],
    subtitle:
      "Start guided diagnosis and understand where to invest more, where to stop, and what to adjust first.",
    primaryCtaLabel: "Start guided diagnosis",
    note: "See the first signal before putting more money at risk.",
  },
  mockup: {
    eyebrow: "Your first signal is ready",
    title: "We found a pattern in your campaigns.",
    insight:
      'The ad "Promo Maio - Criativo 1" gets a lot of attention, but almost no conversation.',
    highLabel: "Clicks",
    lowLabel: "Conversations",
    interpretation: "This may suggest curiosity without buying intent.",
    question: "So which ad actually brings customers?",
    lockedItems: [
      "which ad really generates conversation",
      "where there may be waste",
      "what deserves more investment",
    ],
    ctaLabel: "Start guided diagnosis",
    footerNote: "Start guided diagnosis to see this full comparison.",
  },
} as const;

export const authCopy = {
  page: {
    eyebrow: "Sign in or create an account",
    title: "See in a simple way what really brings customers on WhatsApp.",
    subtitle: "Create your account or sign in to open your first reading.",
  },
  common: {
    nameLabel: "Name",
    namePlaceholder: "Your name",
    emailLabel: "Email",
    emailPlaceholder: "you@email.com",
    passwordLabel: "Password",
    passwordPlaceholder: "At least 8 characters",
    dividerLabel: "or continue with email and password",
    googleButtons: {
      login: {
        label: "Sign in with Google",
        pendingLabel: "Signing in with Google...",
      },
      signup: {
        label: "Create account with Google",
        pendingLabel: "Creating account with Google...",
      },
    },
    googleSignupHint:
      "To create your account with Google, accept the Terms of Use and Privacy Policy.",
    processingLabel: "Processing...",
    emptyCredentialsError: "Enter email and password to continue.",
    missingNameError: "Enter your name to continue.",
    legalNoticePrefix: "By creating your account, you accept the",
    termsLabel: "Terms of Use",
    legalNoticeConnector: "and the",
    privacyLabel: "Privacy Policy",
    legalRequiredError: "Accept the Terms of Use and Privacy Policy to continue.",
    confirmationMessage:
      "Account created. Check your email and then sign in to open your first reading.",
    authErrors: {
      missing_oauth_code: "We could not finish signing in with Google. Try again.",
      oauth_exchange_failed: "We could not finish signing in with Google. Try again.",
    },
    authNotices: {
      continue_google_signup:
        "Your account has not been created yet. Review the consent and continue signup.",
      legal_acceptance_required:
        "Review the Terms of Use and Privacy Policy consent to continue.",
    },
  },
  modes: {
    login: {
      tabLabel: "Sign in",
      pageHeading: "Sign in to continue",
      pageBody: "Go back to your reading and see what needs attention now.",
      modalHeading: "Sign in to continue",
      modalBody: "Go back to your reading and see what needs attention now.",
      helper: null,
      footerPrompt: "Do not have an account yet?",
      footerAction: "Create account",
      submitLabel: "Continue",
    },
    signup: {
      tabLabel: "Create account",
      pageHeading: "Create your account",
      pageBody: "Open your first reading and find what deserves your money.",
      modalHeading: "Create your account",
      modalBody: "Open your first reading and find what deserves your money.",
      helper: "Simple flow: create your account, connect the basics, and open your first reading.",
      footerPrompt: "Already have an account?",
      footerAction: "Sign in",
      submitLabel: "Continue",
    },
  } satisfies Record<AuthModeKey, AuthModeCopy>,
  planHint(plan: SurfacePlan) {
    switch (plan) {
      case "diagnostico":
        return "Selected plan: Free. Continue to open your first reading.";
      case "protecao":
        return "Selected plan: Protection. Continue to see early where there may be waste.";
      case "lucro":
        return "Selected plan: Profit. Continue to follow your campaigns with more context.";
      default:
        return null;
    }
  },
} as const;

export function getAuthErrorMessage(error: string | null | undefined): string | null {
  if (!error) {
    return null;
  }

  return authCopy.common.authErrors[error as keyof typeof authCopy.common.authErrors] ?? error;
}

export function getAuthNoticeMessage(notice: string | null | undefined): string | null {
  if (!notice) {
    return null;
  }

  return authCopy.common.authNotices[notice as keyof typeof authCopy.common.authNotices] ?? notice;
}

export const pricingRegionMap: Record<PricingRegion, RegionPricing> = {
  br: {
    label: BILLING_BUCKET_CONFIG.br.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.br.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.br.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.br.plans.lucro.displayPrice,
    },
  },
  emerging: {
    label: BILLING_BUCKET_CONFIG.emerging.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.emerging.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.emerging.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.emerging.plans.lucro.displayPrice,
    },
  },
  us: {
    label: BILLING_BUCKET_CONFIG.us.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.us.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.us.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.us.plans.lucro.displayPrice,
    },
  },
  eu: {
    label: BILLING_BUCKET_CONFIG.eu.label,
    prices: {
      diagnostico: BILLING_BUCKET_CONFIG.eu.plans.diagnostico.displayPrice,
      protecao: BILLING_BUCKET_CONFIG.eu.plans.protecao.displayPrice,
      lucro: BILLING_BUCKET_CONFIG.eu.plans.lucro.displayPrice,
    },
  },
};

const planDefinitions: Array<{
  id: PricingPlanId;
  name: string;
  role: string;
  description: string;
  gain: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  ctaLabel: string;
  href: string;
  className: string;
}> = [
  {
    id: "diagnostico",
    name: "Free",
    role: "First reading",
    description: "To see the first signal without complications.",
    gain: "Understand which campaigns pull conversation and which ones need review.",
    features: [
      "Up to 10 ads",
      "First account reading",
      "A first signal of possible waste",
    ],
    ctaLabel: "See my diagnosis",
    href: "/signup?plan=diagnostico",
    className: "border-white/10 bg-white/[0.03]",
  },
  {
    id: "protecao",
    name: "Protection",
    role: "Main plan",
    description: "To protect your budget with more clarity.",
    gain: "See what to adjust, what to stop, and what deserves attention first.",
    badge: "Most chosen",
    featured: true,
    features: [
      "Up to 25 ads",
      "Lost-money detector",
      "Simple decisions: stop, adjust, or increase",
      "Main follow-up",
    ],
    ctaLabel: "I want more clarity",
    href: "/signup?plan=protecao",
    className: "border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 to-blue-500/10",
  },
  {
    id: "lucro",
    name: "Profit",
    role: "More context",
    description: "To follow more campaigns without losing clarity.",
    gain: "See where you may grow with more context over time.",
    features: [
      "Up to 100 ads",
      "Everything in Protection",
      "Increase opportunities",
      "Broader view and comparisons",
    ],
    ctaLabel: "I want better follow-up",
    href: "/signup?plan=lucro",
    className: "border-white/10 bg-white/[0.03]",
  },
];

export function getPricingPresentation(params?: {
  countryCode?: string | null;
  acceptLanguage?: string | null;
}): PricingPresentation {
  const region = detectCommercialBucket({
    countryCode: params?.countryCode,
    acceptLanguage: params?.acceptLanguage,
  });
  const regionConfig = pricingRegionMap[region];

  return {
    hero: {
      eyebrow: sharedCopy.navigation.plans,
      title: "Choose how to follow your campaigns.",
      subtitle:
        "Start with the first reading. Continue if you want to follow your campaigns with more clarity.",
      valueStatement:
        "Finding a weak ad early already helps protect your budget.",
    },
    landing: {
      eyebrow: "Unlock the full view",
      title: "Choose how to continue",
      subtitle:
        "Start with the first reading. Continue if you want to follow your campaigns with more clarity.",
      cardTitle: "Protection",
      cardSubtitle: "Main follow-up + clear decisions",
      bullets: [
        "Up to 25 ads",
        "Lost-money detector",
        "Simple decisions: stop, adjust, or increase",
        "Main follow-up",
      ],
      ctaLabel: "See my diagnosis",
    },
    plans: planDefinitions.map((plan) => ({
      ...plan,
      price: regionConfig.prices[plan.id],
      period: plan.id === "diagnostico" ? "" : PRICING_PERIOD,
    })),
    shortcuts: {
      eyebrow: sharedCopy.actions.nextStep,
      title: "Enter the main flow without complications",
      subtitle: "Create your account to open your first reading.",
      signupCtaLabel: "See my diagnosis",
      dashboardCtaLabel: sharedCopy.actions.openDashboard,
      helpCtaLabel: sharedCopy.actions.openHelp,
    },
    region,
  };
}

export const journeyCopy = {
  setup: {
    eyebrow: "Step 1 of 3",
    title: "Let's prepare the right first signal.",
    subtitle:
      "You do not need to set up everything now. Just connect the basics to open a useful first diagnosis and a safer first decision.",
    points: [
      "No long setup.",
      "In the next step, you connect your campaigns.",
      "After that, it already makes sense to see what needs action.",
    ],
    primaryCtaLabel: "Connect campaigns",
    secondaryCtaLabel: "Back to landing",
  },
  connectAds: {
    eyebrow: "Step 2 of 3",
    title: "Connect your campaigns",
    subtitle:
      "One real connection is enough to open a useful first diagnosis and show what deserves attention.",
    providers: {
      meta: {
        title: "Connect Meta",
        description:
          "Use this if your campaigns run on Instagram, Facebook, or WhatsApp.",
      },
      google: {
        title: "Connect Google",
        description:
          "Coming soon. For now, open your first diagnosis by connecting Meta.",
        connectedDescription:
          "Google already appears as a connected source in this account.",
        unavailableLabel: "Coming soon",
        unavailableBody:
          "There is still no real Google Ads connection in this flow. When it is ready, it will show up here.",
      },
    },
    readyEyebrow: "Connection confirmed",
    readyTitle: "You can keep going",
    readyBody:
      "At least one source is already connected for real. Now it makes sense to see the account's first signal.",
    pendingEyebrow: "Before moving on",
    pendingTitle: "Confirm one real connection",
    pendingBody:
      "Without a real connection, the next decision becomes a guess. Connect Meta first.",
    pendingSteps: [
      "Connect Meta.",
      "Confirm the account appears as connected.",
      "Then move on to see the first signal.",
    ],
    connectedProvidersLabel: "Sources already confirmed",
    successMessage: "Connection confirmed. Now you can see the first signal.",
    primaryCtaLabel: "See first signal",
    secondaryCtaLabel: "I need help",
    errors: {
      tenant_not_found:
        "We could not identify your account. Sign in again and try one more time.",
      ad_accounts_missing:
        "The connection is not ready on this side yet. Try again in a moment.",
      save_failed:
        "We could not save the connection right now. Try again in a moment.",
      invalid_state:
        "The connection returned without enough confirmation. Start again.",
      oauth_denied:
        "The connection was canceled before it finished.",
      token_exchange_failed:
        "We could not finish the connection right now. Try again in a moment.",
      token_validation_failed:
        "The connection was received, but it is not ready to move on yet.",
      meta_env_missing:
        "The Meta connection is not ready in this environment yet.",
      google_unavailable:
        "The Google Ads connection is not available in this flow yet.",
      fallback: "We could not finish the connection right now. Try again.",
    },
  },
  analyzing: {
    eyebrow: "Step 3 of 3",
    title: "Your first signal is already coming together.",
    subtitle:
      "No staged waiting. If you want, you can already move on to see what needs attention now.",
    steps: [
      "Campaigns received",
      "First signals organized",
      "Diagnosis ready",
    ],
    readyTitle: "You can open it now",
    readyBody:
      "There is already enough signal to show where there may be waste or opportunity.",
    waitingTitle: "We are still receiving the first signals",
    waitingBody:
      "The first signals may take a little longer to settle. Even so, you can already open it and see what needs action now.",
    primaryCtaLabel: "See first signal",
    secondaryCtaLabel: "Back to connections",
  },
  publicCtaReference: "Start guided diagnosis",
} as const;

export const previewCopy = {
  hero: {
    eyebrow: "First signal",
    title: "Something here needs attention now.",
    subtitle:
      "This is the first aha from the account. Money may be leaking. There may be room to scale. The point now is to decide with more confidence.",
  },
  labels: {
    observed: "What showed up",
    meaning: "What this may cost",
    nextAction: "What to do now",
    lockedTitle: "When you continue, you also see",
  },
  lockedItems: [
    "where money may be slipping away",
    "where it is worth adjusting before pushing harder",
    "where there may be room to scale",
  ],
  primaryCtaLabel: "Continue to protect budget",
  secondaryCtaLabel: "Back to connections",
  publicCtaReference: "Start guided diagnosis",
} as const;

export const paywallCopy = {
  hero: {
    eyebrow: "Protect budget and find profit",
    title: "You already saw a real signal.",
    subtitle:
      "From here, the product helps defend what is leaking and find where it is worth investing more. No guessing. No excess.",
  },
  note: {
    title: "What continues from here",
    body:
      "The first signal already showed there is a real decision to make. The next step is to keep going with more basis to stop, adjust, or scale.",
  },
  bullets: [
    "see where to cut waste first",
    "see what deserves adjustment before pushing harder",
    "see where there may be more profit",
  ],
  primaryCtaLabel: "Keep going to protect budget and find profit",
  secondaryCtaLabel: "Back to the first signal",
  publicCtaReference: "Start guided diagnosis",
} as const;

export const helpCopy = {
  hero: {
    eyebrow: sharedCopy.navigation.help,
    title: "Need help getting unstuck?",
    subtitle: "Find help for connection, reading, and billing.",
  },
  sections: {
    quickLinksEyebrow: "Shortcuts",
    quickLinksTitle: "Open the right help",
    productMapEyebrow: "If you get stuck",
    recommendedFlowEyebrow: "First steps",
    returnLoopEyebrow: "After the first reading",
    returnLoopTitle: "How to keep going with clarity",
  },
  recommendedFlow: {
    steps: [
      "If a connection is still missing, start by connecting your campaigns.",
      "If the first reading is already open, use preview to understand the first signal.",
      "Then use the dashboard to follow what to keep, adjust, stop, or watch.",
      "If you are unsure about plans, compare what changes between Free, Protection, and Profit.",
    ],
    primaryCtaLabel: sharedCopy.actions.openDashboard,
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
  },
  returnLoop: {
    steps: [
      "Use the first reading as your starting point.",
      "When you change campaigns, come back to see whether the reading changed.",
      "In the dashboard, review what deserves growth, what needs adjustment, and what lost strength.",
    ],
  },
} as const;

export const dashboardCopy = {
  loading: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "Opening your reading",
    subtitle:
      "Fetching the latest signals to show what deserves attention.",
  },
  error: {
    eyebrow: sharedCopy.navigation.dashboard,
    title: "We could not open your reading",
    fallbackMessage: "The reading data did not arrive as expected.",
    sessionRequired: "Sign in to open the dashboard.",
    invalidResponse: "Unexpected dashboard response.",
    loadFailed: "Error loading dashboard data.",
    serverContextMessage:
      "We could not load the dashboard's initial context on the server.",
    retryLabel: "Try again",
    activationLabel: sharedCopy.actions.continueActivation,
    helpLabel: sharedCopy.actions.openHelp,
  },
  header: {
    eyebrow: "Full view",
    title: "What deserves attention now",
    subtitle:
      "See what needs attention first and decide the next adjustment with more clarity.",
    monitoredAdsLabel: "Tracked ads",
    summaryEyebrow: "Quick read",
    summaryTitle: "Start with these three answers",
    summaryCards: [
      {
        title: "What seems to work",
        body: "See where your campaigns show the strongest signal.",
      },
      {
        title: "Where there may be waste",
        body: "Find what deserves review before investing more.",
      },
      {
        title: "What to do now",
        body: "Get clear direction for the next adjustment.",
      },
    ],
  },
  banner: {
    eyebrow: "Main reading",
    fallbackPrimary: "Your account already shows a path",
    impactLabel: "Money at risk",
    impactDescription:
      "This value shows how much may be at risk in this group.",
  },
  handoff: {
    eyebrow: "Your first reading",
    dismissLabel: "Close",
    meaningLabel: "What we saw",
    actionLabel: "What to do now",
    continuationLabel: "Next step",
    continuationBody:
      "Use this reading as a starting point and come back here to follow what changed.",
    confidenceLabels: {
      high: "High confidence",
      medium: "Moderate confidence",
      low: "Early confidence",
      fallback: "Early confidence",
    },
  },
  activation: {
    eyebrow: "Suggested action now",
    goalLabels: {
      increaseSales: "Current goal: increase with more clarity",
      reduceWaste: "Current goal: cut waste",
      fallback: "Current goal: gain clarity",
    },
    confidenceLabels: {
      high: "High confidence",
      medium: "Moderate confidence",
      low: "Early confidence",
    },
    fields: {
      ad: "Ad",
      campaign: "Campaign",
      revenue: "Sales found",
      profit: "Estimated profit",
    },
    actions: {
      primaryScale: "Mark to increase",
      secondaryReview: "Mark to review",
      primaryReview: "Mark to review",
      secondaryScale: "Mark to increase",
    },
  },
  empty: {
    eyebrow: sharedCopy.actions.whatNow,
    title: "There are still not enough signals to open the full reading",
    description:
      "As soon as your campaigns bring enough signals, we show what deserves attention.",
    primaryCtaLabel: "Connect ads",
    secondaryCtaLabel: sharedCopy.actions.continueActivation,
    followUpNote:
      "In the meantime, connect the basics and come back here to follow the reading.",
  },
  sections: {
    radar: {
      eyebrow: sharedCopy.actions.whatNow,
      title: "Start with what needs attention",
      hint: "Choose a group to focus the next decision.",
      clearFilterLabel: "Clear filter",
    },
    kpis: {
      eyebrow: "Moment summary",
      title: "Support numbers",
      labels: {
        spend: "Spend",
        revenue: "Sales found",
        profit: "Estimated profit",
        avgReturn: "Average return",
        totalAds: "Ads",
      },
    },
    table: {
      eyebrow: "Main list",
      title: "Ads that need a decision",
      activeFilterPrefix: "Active filter:",
      emptyLabel: "No ads found for this filter.",
      headers: {
        ad: "Ad",
        campaign: "Campaign",
        spend: "Spend",
        revenue: "Sales",
        profit: "Profit",
        result: "Return",
        action: "Do now",
        reason: "Reason",
      },
    },
    insights: {
      eyebrow: "Readings",
      title: "Current readings",
      emptyLabel: "No reading available right now.",
    },
  },
  radarZoneLabels: {
    money_leak: "There may be waste",
    losing_money: "Needs adjustment",
    keep_watching: "Worth watching",
    scale_opportunity: "Shows a good signal",
  },
  decisionLabels: {
    PAUSE: sharedCopy.decisions.stop,
    ADJUST: sharedCopy.decisions.adjust,
    SCALE: sharedCopy.decisions.scale,
    OBSERVE: sharedCopy.decisions.watch,
  },
} as const;

export const integrationsCopy = {
  ads: {
    loading: "Loading your connections...",
    unauth: {
      title: "Campaign connections",
      subtitle: "Sign in to connect your accounts and continue to the first reading.",
      loginLabel: "Sign in",
      backLabel: "Back to dashboard",
    },
    header: {
      eyebrow: sharedCopy.navigation.integrations,
      title: "Connect and review your Meta Ads accounts",
      backLabel: sharedCopy.actions.back,
      refreshLabel: "Refresh connections",
    },
    empty: {
      title: "No connected account",
      subtitle: "Connect your account to feed the first reading.",
      primaryCtaLabel: "Connect Meta Ads",
      secondaryCtaLabel: sharedCopy.actions.openHelp,
    },
    connected: {
      title: "Connected accounts",
      syncLabel: "Refresh accounts",
      reconnectLabel: "Reconnect Meta Ads",
    },
    statusLabels: {
      active: "Active",
      disabled: "Disabled",
      pendingRiskReview: "Under review",
      closed: "Closed",
      unknown: "Undefined",
    },
    oauthErrors: {
      meta_env_missing: "The Meta connection is not ready in this environment yet.",
      unauthorized: "Session expired. Sign in again.",
      tenant_not_found: "We could not find your account to finish the connection.",
      invalid_state: "The connection returned without enough confirmation. Start again.",
      token_exchange_failed: "We could not finish the connection right now.",
      save_failed: "We could not save the connection right now.",
      oauth_denied: "The connection was canceled before it finished.",
    },
    messages: {
      syncWarning:
        "Account connected locally. Start a new connection if you need to refresh Meta data.",
      loadFailed: "Failed to check connected accounts.",
      connectionError: "Connection error while checking Meta accounts.",
    },
    tableHeaders: {
      name: "Name",
      id: "ID",
      currency: "Currency",
      status: "Status",
    },
  },
  radar: {
    loading: "Loading your readings...",
    unauth: {
      title: "Sign in to open your readings",
      subtitle: "Sign in to see what deserves attention now.",
      loginLabel: "Sign in",
    },
    error: {
      title: "We could not open your readings",
      retryLabel: "Try again",
    },
    header: {
      eyebrow: sharedCopy.navigation.radar,
      title: "What deserves attention now",
      subtitle: "Use this page to review important signals without going too deep.",
      backLabel: "Back to dashboard",
      refreshLabel: "Refresh",
    },
    metrics: {
      wastedLabel: "At risk",
      confidenceLabel: "Reading clarity",
      projectedRevenueLabel: "Return potential",
    },
    insights: {
      title: "Today's readings",
      emptyTitle: "Nothing urgent right now.",
      emptySubtitle:
        "Come back after new sales or campaign changes to compare what changed.",
      impactPrefix: "At risk",
      confidencePrefix: "Clarity",
      potentialPrefix: "7-day potential",
      footerHint: "Use the dashboard to compare this reading with the rest of the account.",
      autoFallbackMessage: "Reading generated automatically.",
      tenantReadyLabel: "Connected account ready for review.",
    },
    errors: {
      sessionRequired: "Sign in to access your readings.",
      tenantMissing: "We could not identify the account for this session.",
      loadFailed: "Connection error while loading readings.",
    },
    decisionLabels: {
      stop: "Stop",
      scale: "Increase",
      adjust: "Adjust",
      observe: "Watch",
    },
    readingCount(count: number) {
      return `${count} ${count === 1 ? "reading to review" : "readings to review"}`;
    },
  },
} as const;
