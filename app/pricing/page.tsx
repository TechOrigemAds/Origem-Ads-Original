import { DM_Sans, Syne } from "next/font/google";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import LandingFooter from "@/components/landing/LandingFooter";
import PricingSection from "@/components/landing/PricingSection";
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

export default function PricingPage() {
  return (
    <MarketingShell
      authMode="modal"
      contentClassName={`${dmSans.variable} ${syne.variable} font-[var(--font-landing-body)]`}
    >
      <div className="relative z-10 pt-6">
        <PricingSection variant="full" />
        <LandingFooter />
      </div>

      <LandingAuthModal />
    </MarketingShell>
  );
}
