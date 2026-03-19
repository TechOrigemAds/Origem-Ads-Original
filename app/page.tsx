import { DM_Sans, Syne } from "next/font/google";
import { cookies, headers } from "next/headers";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import LandingFooter from "@/components/landing/LandingFooter";
import PlansSection from "@/components/landing/PlansSection";
import ProofSection from "@/components/landing/ProofSection";
import MarketingShell from "@/components/shells/MarketingShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getCommercialRequestContext } from "@/lib/billingConfig";
import { getFooterCopy } from "@/lib/copy/footerCopy";
import { getPricingPresentation } from "@/lib/copy/pricingCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
import { buildLandingExperience } from "@/lib/landing/landingExperience";
import { resolveLandingCta } from "@/lib/landing/resolveLandingCta";
import { resolveLocaleFromCookies } from "@/lib/locale";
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

export default async function Home() {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const locale = resolveLocaleFromCookies(cookieStore);
  const publicSharedCopy = getSharedCopy(locale);
  const publicFooterCopy = getFooterCopy(locale);

  const pricing = getPricingPresentation({
    ...getCommercialRequestContext(requestHeaders),
    locale,
  });

  const landingExperience = buildLandingExperience({ locale, pricing });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthenticated = Boolean(user);

  const heroPrimaryCta = resolveLandingCta({
    intent: landingExperience.hero.primaryCtaIntent,
    context: { isAuthenticated },
  });

  const proofSecondaryCta = resolveLandingCta({
    intent: landingExperience.proof.secondaryCtaIntent,
    context: { isAuthenticated },
  });

  const planProtecaoCta = resolveLandingCta({
    intent: "plan_protecao",
    context: { isAuthenticated },
  });

  const planLucroCta = resolveLandingCta({
    intent: "plan_lucro",
    context: { isAuthenticated },
  });

  const scaleCta = resolveLandingCta({
    intent: landingExperience.scale.ctaIntent,
    context: { isAuthenticated },
  });

  return (
    <MarketingShell
      authMode="modal"
      isAuthenticated={isAuthenticated}
      landingNavbarCopy={landingExperience.navbar}
      publicSharedCopy={publicSharedCopy}
      currentLocale={locale}
      contentClassName={`${dmSans.variable} ${syne.variable} font-[var(--font-landing-body)]`}
    >
      <PublicPageInstrumentation
        page="/"
        section="landing"
        locale={locale}
        isAuthenticated={isAuthenticated}
      />

      <div className="relative z-10">
        <HeroSection
          data={landingExperience.hero}
          primaryCta={heroPrimaryCta}
        />

        <ProofSection
          data={landingExperience.proof}
          secondaryCta={proofSecondaryCta}
        />

        <HowItWorksSection data={landingExperience.howItWorks} />

        <PlansSection
          data={landingExperience.plans}
          scale={landingExperience.scale}
          resolvedCtas={{
            protecao: planProtecaoCta,
            lucro: planLucroCta,
            scale: scaleCta,
          }}
        />

        <LandingFooter
          isAuthenticated={isAuthenticated}
          publicSharedCopy={publicSharedCopy}
          publicFooterCopy={publicFooterCopy}
        />
      </div>

      {!isAuthenticated ? <LandingAuthModal /> : null}
    </MarketingShell>
  );
}