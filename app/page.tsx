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
import LandingRadarMock from "@/components/landing/LandingRadarMock";
import StickyMobileCTA from "@/components/landing/StickyMobileCTA";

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
      <div className="absolute inset-0 -z-30 bg-[var(--oa-surface-lowest)]" />

      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_center,color-mix(in_srgb,var(--oa-spotlight)_34%,transparent)_0%,transparent_30%),linear-gradient(180deg,var(--oa-surface-lowest)_0%,var(--oa-surface)_34%,var(--oa-surface-low)_70%,var(--oa-surface-lowest)_100%)]" />

      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--oa-spotlight)_18%,transparent)_0%,transparent_180px)]" />

      <LandingNavbar />

      <div className="relative z-10">
        <HeroSection />

        <section
          id="radar"
          className="relative px-4 pb-6 pt-2 sm:px-6 sm:pt-3 lg:px-8 lg:pb-8 lg:pt-4"
        >
          <div className="mx-auto max-w-[1200px]">
            <div>
              <LandingRadarMock />
            </div>
          </div>
        </section>

        <div id="como-funciona">
          <HowItWorksSection />
        </div>
        <div id="por-que">
          <PainSection />
        </div>
        <PricingSection />
        <FinalCtaSection />
        <div id="faq">
          <FAQSection />
        </div>
        <LandingFooter />
      </div>

      <LandingAuthModal />
      <StickyMobileCTA />
    </main>
  );
}

