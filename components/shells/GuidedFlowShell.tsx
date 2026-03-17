"use client";

import type { ReactNode } from "react";
import GuidedFlowHeader from "@/components/shells/GuidedFlowHeader";
import type { SiteLocale } from "@/lib/locale";

type GuidedFlowShellProps = {
  children: ReactNode;
  eyebrow: string;
  contextLabel: string;
  backHref: string;
  exitHref?: string;
  backLabel: string;
  exitLabel: string;
  currentLocale: SiteLocale;
  contentClassName?: string;
};

export default function GuidedFlowShell({
  children,
  eyebrow,
  contextLabel,
  backHref,
  exitHref,
  backLabel,
  exitLabel,
  currentLocale,
  contentClassName = "",
}: GuidedFlowShellProps) {
  return (
    <main className="oa-shell oa-shell-guided">
      <div aria-hidden="true" className="oa-shell-blur" />
      <div className="relative z-10">
        <GuidedFlowHeader
          eyebrow={eyebrow}
          contextLabel={contextLabel}
          backHref={backHref}
          exitHref={exitHref}
          backLabel={backLabel}
          exitLabel={exitLabel}
          currentLocale={currentLocale}
        />
        <div className={contentClassName}>{children}</div>
      </div>
    </main>
  );
}
