"use client";

import type { ReactNode } from "react";
import type { LandingCopy } from "@/lib/copy/landingCopy";
import MarketingHeader from "@/components/shells/MarketingHeader";

type MarketingShellProps = {
  children: ReactNode;
  authMode?: "modal" | "route";
  contentClassName?: string;
  isAuthenticated?: boolean;
  landingNavbarCopy?: LandingCopy["navbar"];
};

export default function MarketingShell({
  children,
  authMode = "modal",
  contentClassName = "",
  isAuthenticated = false,
  landingNavbarCopy,
}: MarketingShellProps) {
  return (
    <main className="oa-shell oa-shell-marketing overflow-x-clip">
      <div aria-hidden="true" className="oa-shell-blur" />
      <div className="relative z-10">
        <MarketingHeader
          authMode={authMode}
          isAuthenticated={isAuthenticated}
          landingNavbarCopy={landingNavbarCopy}
        />
        <div className={contentClassName}>{children}</div>
      </div>
    </main>
  );
}
