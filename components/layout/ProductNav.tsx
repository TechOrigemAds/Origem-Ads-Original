"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigationCopy } from "@/lib/copy/navigationCopy";
import BrandMark from "@/components/shells/BrandMark";
import LocaleSwitcher from "@/components/shells/LocaleSwitcher";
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
    ? "border-[rgba(34,91,216,0.18)] bg-[rgba(34,91,216,0.10)] text-[var(--oa-accent-strong)] shadow-[0_10px_24px_rgba(34,91,216,0.08)]"
    : "border-[var(--oa-border)] bg-white/70 text-[var(--oa-muted)] hover:border-[rgba(34,91,216,0.16)] hover:text-[var(--oa-ink-strong)]";
}

export default function ProductNav() {
  const pathname = usePathname();

  return (
    <div className="mb-6 rounded-[32px] border border-[var(--oa-border)] bg-[rgba(255,255,255,0.84)] p-4 shadow-[0_24px_70px_rgba(15,23,40,0.10)] backdrop-blur-xl">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <BrandMark subtitle={navigationCopy.brandSubtitle} />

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

        <div className="flex flex-wrap items-center gap-2">
          <LocaleSwitcher />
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
