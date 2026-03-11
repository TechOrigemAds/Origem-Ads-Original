import type { ReactNode } from "react";
import { OnboardingProgressProvider } from "@/lib/onboarding/state";

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return <OnboardingProgressProvider>{children}</OnboardingProgressProvider>;
}
