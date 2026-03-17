"use client";

import Link from "next/link";
import { sharedCopy } from "@/lib/copy/sharedCopy";

type BrandMarkProps = {
  href?: string;
  compact?: boolean;
  name?: string;
  subtitle?: string;
};

export default function BrandMark({
  href = "/",
  compact = false,
  name = sharedCopy.brand.name,
  subtitle = sharedCopy.brand.subtitle,
}: BrandMarkProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-3 text-[var(--oa-ink-strong)]">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--oa-border)] bg-white text-sm font-bold shadow-[0_12px_28px_rgba(15,23,40,0.08)]">
        OA
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold tracking-[-0.02em]">
          {name}
        </span>
        {!compact ? (
          <span className="block text-xs text-[var(--oa-muted)]">{subtitle}</span>
        ) : null}
      </span>
    </Link>
  );
}
