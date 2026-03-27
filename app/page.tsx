import { redirect } from "next/navigation";
import { DM_Sans, Syne } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_POST_AUTH_REDIRECT } from "@/lib/auth-redirect";
import "@/app/landing-theme.css";

import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import PainSection from "@/components/landing/PainSection";
import PricingSection from "@/components/landing/PricingSection";
import FAQSection from "@/components/landing/FAQSection";
import FinalCtaSection from "@/components/landing/FinalCtaSection";
import LandingFooter from "@/components/landing/LandingFooter";
import LandingNavbar from "@/components/landing/LandingNavbar";
import LandingAuthModal from "@/components/landing/LandingAuthModal";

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

  if (user) {
    redirect(DEFAULT_POST_AUTH_REDIRECT);
  }

  return (
    <main
      className={`${dmSans.variable} ${syne.variable} landing-theme relative isolate min-h-screen overflow-x-hidden bg-[var(--oa-bg)] font-[var(--font-landing-body)] text-[var(--oa-text-primary)]`}
    >
      <div className="absolute inset-0 -z-30 bg-[#09090B]" />

      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_center,rgba(245,158,11,0.10),transparent_18%),radial-gradient(circle_at_top_left,rgba(245,158,11,0.06),transparent_24%),radial-gradient(circle_at_top_right,rgba(239,68,68,0.05),transparent_22%),linear-gradient(180deg,#09090B_0%,#0B0B10_38%,#09090B_100%)]" />

      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(255,255,255,0.025)_0px,rgba(255,255,255,0.01)_72px,rgba(255,255,255,0)_160px)]" />

      <LandingNavbar />

      <div className="relative z-10">
        <HeroSection />
        <HowItWorksSection />
        <PainSection />
        <PricingSection />
        <FAQSection />
        <FinalCtaSection />
        <LandingFooter />
      </div>

      <LandingAuthModal />
    </main>
  );
}