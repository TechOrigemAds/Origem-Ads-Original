import { DM_Sans, Syne } from "next/font/google";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import LandingFooter from "@/components/landing/LandingFooter";
import LandingNavbar from "@/components/landing/LandingNavbar";
import PricingSection from "@/components/landing/PricingSection";
import "@/app/landing-theme.css";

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
    <main
      className={`${dmSans.variable} ${syne.variable} landing-theme relative min-h-screen overflow-x-clip bg-[var(--oa-bg)] font-[var(--font-landing-body)] text-[var(--oa-text-primary)]`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(180deg,var(--oa-surface-lowest)_0%,var(--oa-surface)_42%,var(--oa-surface-low)_78%,var(--oa-surface-lowest)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-20 -top-40 z-0 h-[560px] w-[560px] rounded-full bg-[color:var(--oa-spotlight)] opacity-35 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-28 bottom-[14%] z-0 h-[460px] w-[460px] rounded-full bg-[color:var(--oa-spotlight)] opacity-20 blur-[120px]"
      />

      <LandingNavbar />

      <div className="relative z-10 pt-24">
        <PricingSection />
        <LandingFooter />
      </div>

      <LandingAuthModal />
    </main>
  );
}
