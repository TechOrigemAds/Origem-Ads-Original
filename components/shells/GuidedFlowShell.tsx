"use client";

import type { ReactNode } from "react";
import GuidedFlowHeader from "@/components/shells/GuidedFlowHeader";

type GuidedFlowShellProps = {
  children: ReactNode;
  eyebrow: string;
  contextLabel: string;
  backHref: string;
  exitHref?: string;
  contentClassName?: string;
};

export default function GuidedFlowShell({
  children,
  eyebrow,
  contextLabel,
  backHref,
  exitHref,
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
        />
        <div className={contentClassName}>{children}</div>
      </div>
    </main>
  );
}
