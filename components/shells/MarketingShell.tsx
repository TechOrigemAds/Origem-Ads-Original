"use client";

import type { ReactNode } from "react";
import MarketingHeader from "@/components/shells/MarketingHeader";

type MarketingShellProps = {
  children: ReactNode;
  authMode?: "modal" | "route";
  contentClassName?: string;
  isAuthenticated?: boolean;
};

export default function MarketingShell({
  children,
  authMode = "modal",
  contentClassName = "",
  isAuthenticated = false,
}: MarketingShellProps) {
  return (
    <main className="oa-shell oa-shell-marketing overflow-x-clip">
      <div aria-hidden="true" className="oa-shell-blur" />
      <div className="relative z-10">
        <MarketingHeader authMode={authMode} isAuthenticated={isAuthenticated} />
        <div className={contentClassName}>{children}</div>
      </div>
    </main>
  );
}
