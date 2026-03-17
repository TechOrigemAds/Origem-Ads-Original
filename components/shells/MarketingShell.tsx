"use client";

import type { ReactNode } from "react";
import type { LandingCopy } from "@/lib/copy/landingCopy";
import type { SharedCopy } from "@/lib/copy/sharedCopy";
import MarketingHeader from "@/components/shells/MarketingHeader";
import type { SiteLocale } from "@/lib/locale";

type MarketingShellProps = {
  children: ReactNode;
  authMode?: "modal" | "route";
  contentClassName?: string;
  isAuthenticated?: boolean;
  landingNavbarCopy?: LandingCopy["navbar"];
  publicSharedCopy?: SharedCopy;
  currentLocale?: SiteLocale;
};

export default function MarketingShell({
  children,
  authMode = "modal",
  contentClassName = "",
  isAuthenticated = false,
  landingNavbarCopy,
  publicSharedCopy,
  currentLocale = "pt-BR",
}: MarketingShellProps) {
  return (
    <main className="oa-shell oa-shell-marketing overflow-x-clip">
      <div aria-hidden="true" className="oa-shell-blur" />
      <div className="relative z-10">
        <MarketingHeader
          authMode={authMode}
          isAuthenticated={isAuthenticated}
          landingNavbarCopy={landingNavbarCopy}
          publicSharedCopy={publicSharedCopy}
          currentLocale={currentLocale}
        />
        <div className={contentClassName}>{children}</div>
      </div>
    </main>
  );
}
