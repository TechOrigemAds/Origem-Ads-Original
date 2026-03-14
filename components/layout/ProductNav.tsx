"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigationCopy } from "@/lib/copy/navigationCopy";
import {
  productPrimaryNav,
  productSecondaryNav,
  type SiteNavItem,
} from "@/lib/site/navigation";

function isActive(pathname: string, item: SiteNavItem): boolean {
  if (pathname === item.href) {
    return true;
  }

  return item.aliases?.some((alias) => pathname === alias || pathname.startsWith(`${alias}/`)) ?? false;
}

function navItemClassName(active: boolean): string {
  return active
    ? "border-cyan-300/40 bg-cyan-400/15 text-cyan-100"
    : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white";
}

export default function ProductNav() {
  const pathname = usePathname();

  return (
    <div className="mb-6 rounded-3xl border border-slate-800/80 bg-slate-950/70 p-4 shadow-[0_24px_80px_rgba(2,6,23,0.35)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex items-center gap-3 text-white">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-sm font-bold text-slate-950">
              OA
            </span>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{navigationCopy.brandLabel}</p>
              <p className="text-sm font-semibold text-white">{navigationCopy.brandSubtitle}</p>
            </div>
          </Link>
        </div>

        <nav className="flex flex-wrap gap-2">
          {productPrimaryNav.map((item) => {
            const active = isActive(pathname, item);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full border px-3 py-2 text-sm font-medium transition-colors ${navItemClassName(active)}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap gap-2">
          {productSecondaryNav.map((item) => {
            const active = isActive(pathname, item);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full border px-3 py-2 text-sm font-medium transition-colors ${navItemClassName(active)}`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
