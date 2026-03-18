import { DM_Sans, Syne } from "next/font/google";
import { cookies } from "next/headers";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import LandingFooter from "@/components/landing/LandingFooter";
import PlansSection from "@/components/landing/PlansSection";
import ProofSection from "@/components/landing/ProofSection";
import MarketingShell from "@/components/shells/MarketingShell";
import PublicPageInstrumentation from "@/components/tracking/PublicPageInstrumentation";
import { getLandingCopy } from "@/lib/copy/landingCopy";
import { getFooterCopy } from "@/lib/copy/footerCopy";
import { getSharedCopy } from "@/lib/copy/sharedCopy";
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
  const locale = resolveLocaleFromCookies(cookieStore);
  const landingCopy = getLandingCopy(locale);
  const publicSharedCopy = getSharedCopy(locale);
  const publicFooterCopy = getFooterCopy(locale);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isAuthenticated = Boolean(user);

  return (
    <MarketingShell
      authMode="modal"
      isAuthenticated={isAuthenticated}
      landingNavbarCopy={landingCopy.navbar}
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
          isAuthenticated={isAuthenticated}
          copy={landingCopy}
          publicSharedCopy={publicSharedCopy}
        />
        <ProofSection copy={landingCopy} />
        <HowItWorksSection copy={landingCopy} />
        <PlansSection copy={landingCopy} locale={locale} isAuthenticated={isAuthenticated} />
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
