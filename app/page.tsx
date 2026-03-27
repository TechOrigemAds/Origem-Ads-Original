import { redirect } from "next/navigation";
import { DM_Sans, Syne } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_POST_AUTH_REDIRECT } from "@/lib/auth-redirect";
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
      className={`${dmSans.variable} ${syne.variable} relative isolate min-h-screen overflow-x-hidden bg-[#030816] font-[var(--font-landing-body)] text-slate-100`}
    >
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.10),transparent_20%),radial-gradient(circle_at_top_right,rgba(16,185,129,0.08),transparent_24%),linear-gradient(180deg,#030816_0%,#071123_52%,#030816_100%)]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(255,255,255,0.02)_0,rgba(255,255,255,0)_120px)]" />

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
