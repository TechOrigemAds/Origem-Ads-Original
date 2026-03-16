import { DM_Sans, Syne } from "next/font/google";
import FinalCtaSection from "@/components/landing/FinalCtaSection";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import LandingFooter from "@/components/landing/LandingFooter";
import PainSection from "@/components/landing/PainSection";
import PricingSection from "@/components/landing/PricingSection";
import ValueProofSection from "@/components/landing/ValueProofSection";
import MarketingShell from "@/components/shells/MarketingShell";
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isAuthenticated = Boolean(user);

  return (
    <MarketingShell
      authMode="modal"
      isAuthenticated={isAuthenticated}
      contentClassName={`${dmSans.variable} ${syne.variable} font-[var(--font-landing-body)]`}
    >
      <div className="relative z-10">
        <HeroSection isAuthenticated={isAuthenticated} />
        <PainSection />
        <ValueProofSection />
        <HowItWorksSection />
        <PricingSection variant="landing" isAuthenticated={isAuthenticated} />
        <FinalCtaSection isAuthenticated={isAuthenticated} />
        <LandingFooter isAuthenticated={isAuthenticated} />
      </div>

      {!isAuthenticated ? <LandingAuthModal /> : null}
    </MarketingShell>
  );
}
