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

export default function Home() {
  return (
    <MarketingShell
      authMode="modal"
      contentClassName={`${dmSans.variable} ${syne.variable} font-[var(--font-landing-body)]`}
    >
      <div className="relative z-10">
        <HeroSection />
        <PainSection />
        <ValueProofSection />
        <HowItWorksSection />
        <PricingSection variant="landing" />
        <FinalCtaSection />
        <LandingFooter />
      </div>

      <LandingAuthModal />
    </MarketingShell>
  );
}
