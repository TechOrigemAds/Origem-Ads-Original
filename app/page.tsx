import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_POST_AUTH_REDIRECT } from "@/lib/auth-redirect";

import { DM_Sans, Syne } from "next/font/google";
import FinalCtaSection from "@/components/landing/FinalCtaSection";
import FAQSection from "@/components/landing/FAQSection";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import LandingFooter from "@/components/landing/LandingFooter";
import LandingNavbar from "@/components/landing/LandingNavbar";
import PainSection from "@/components/landing/PainSection";
import PricingSection from "@/components/landing/PricingSection";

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
  // 🔐 CLIENT SERVER DO SUPABASE
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 🚨 REDIRECT SE ESTIVER LOGADO
  if (user) {
    redirect(DEFAULT_POST_AUTH_REDIRECT);
  }

  // 🌐 LANDING NORMAL
  return (
    <main
      className={`${dmSans.variable} ${syne.variable} relative isolate min-h-screen overflow-x-hidden bg-[#050b18] font-[var(--font-landing-body)] text-slate-100`}
    >
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.08),transparent_28%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.12),transparent_34%),linear-gradient(180deg,#050b18_0%,#07101f_100%)]" />

      <LandingNavbar />

      <div className="relative z-10">
        <HeroSection />
        <PainSection />
        <HowItWorksSection />
        <PricingSection />
        <FAQSection />
        <FinalCtaSection />
        <LandingFooter />
      </div>

      <LandingAuthModal />
    </main>
  );
}