"use client";

import Link from "next/link";
import BrandMark from "@/components/shells/BrandMark";
import LocaleSwitcher from "@/components/shells/LocaleSwitcher";
import type { SiteLocale } from "@/lib/locale";

type GuidedFlowHeaderProps = {
  eyebrow: string;
  contextLabel: string;
  backHref: string;
  exitHref?: string;
  backLabel: string;
  exitLabel: string;
  currentLocale: SiteLocale;
};

export default function GuidedFlowHeader({
  eyebrow,
  contextLabel,
  backHref,
  exitHref = "/dashboard",
  backLabel,
  exitLabel,
  currentLocale,
}: GuidedFlowHeaderProps) {
  return (
    <header className="oa-header-shell">
      <div className="oa-container-guided flex min-h-[76px] flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <BrandMark compact subtitle={contextLabel} />
          <div className="hidden h-10 w-px bg-[var(--oa-border)] sm:block" />
          <div className="min-w-0">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[var(--oa-accent-strong)]">
              {eyebrow}
            </p>
            <p className="text-sm text-[var(--oa-muted)]">{contextLabel}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LocaleSwitcher currentLocale={currentLocale} />
          <Link href={backHref} className="oa-button-secondary px-4 py-2 text-sm">
            {backLabel}
          </Link>
          <Link href={exitHref} className="oa-button-secondary px-4 py-2 text-sm">
            {exitLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}
