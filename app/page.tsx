import { DM_Sans, Syne } from "next/font/google";
import FinalCtaSection from "@/components/landing/FinalCtaSection";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import LandingFooter from "@/components/landing/LandingFooter";
import LandingNavbar from "@/components/landing/LandingNavbar";
import PainSection from "@/components/landing/PainSection";
import PricingSection from "@/components/landing/PricingSection";
import SocialProofSection from "@/components/landing/SocialProofSection";
import TestimonialsSection from "@/components/landing/TestimonialsSection";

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
    <main
      className={`${dmSans.variable} ${syne.variable} relative min-h-screen overflow-x-clip bg-[#050b18] font-[var(--font-landing-body)] text-slate-100`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 [background-image:linear-gradient(rgba(59,130,246,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.05)_1px,transparent_1px)] [background-size:60px_60px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-20 -top-40 z-0 h-[600px] w-[600px] rounded-full bg-blue-500/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-32 bottom-[18%] z-0 h-[520px] w-[520px] rounded-full bg-emerald-400/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-[12%] top-[48%] z-0 h-[420px] w-[420px] rounded-full bg-blue-400/10 blur-[120px]"
      />

      <LandingNavbar />

      <div className="relative z-10">
        <HeroSection />
        <PainSection />
        <HowItWorksSection />
        <SocialProofSection />
        <TestimonialsSection />
        <PricingSection />
        <FinalCtaSection />
        <LandingFooter />
      </div>

      <LandingAuthModal />
    </main>
  );
}
