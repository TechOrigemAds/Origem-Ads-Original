"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  productPrimaryNav,
  productSecondaryNav,
  type SiteNavItem,
} from "@/lib/site/navigation";

type ProductNavProps = {
  mode?: "default" | "activation";
};

const activationPrimaryNav: SiteNavItem[] = [
  {
    href: "/setup",
    label: "Ativação",
    aliases: ["/setup", "/analyzing", "/preview", "/paywall", "/onboarding"],
  },
  {
    href: "/help",
    label: "Ajuda",
  },
];

const activationSecondaryNav: SiteNavItem[] = [
  {
    href: "/pricing",
    label: "Planos",
  },
];

function isActive(pathname: string, item: SiteNavItem): boolean {
  if (pathname === item.href) {
    return true;
  }

  return (
    item.aliases?.some(
      (alias) => pathname === alias || pathname.startsWith(`${alias}/`)
    ) ?? false
  );
}

function navItemClassName(active: boolean): string {
  return active
    ? "border-cyan-300/40 bg-cyan-400/15 text-cyan-100 shadow-[0_0_0_1px_rgba(103,232,249,0.08)]"
    : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white";
}

export default function ProductNav({
  mode = "default",
}: ProductNavProps) {
  const pathname = usePathname();

  const primaryNav =
    mode === "activation" ? activationPrimaryNav : productPrimaryNav;
  const secondaryNav =
    mode === "activation" ? activationSecondaryNav : productSecondaryNav;

  const brandHref = mode === "activation" ? "/setup" : "/dashboard";

  return (
    <div className="mb-6 rounded-[28px] border border-slate-800/80 bg-slate-950/70 p-4 shadow-[0_24px_80px_rgba(2,6,23,0.35)] backdrop-blur">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Link
          href={brandHref}
          className="inline-flex min-w-0 items-center gap-3 text-white"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-[0_10px_30px_rgba(2,6,23,0.28)]">
            <Image
              src="/brand/origem-mark.png"
              alt="Origem Ads"
              width={40}
              height={40}
              priority={mode === "activation"}
              className="h-10 w-10 object-contain"
            />
          </span>

          <span className="truncate text-base font-semibold tracking-[0.01em] text-white">
            Origem Ads
          </span>
        </Link>

        <nav className="flex flex-wrap gap-2">
          {primaryNav.map((item) => {
            const active = isActive(pathname, item);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${navItemClassName(
                  active
                )}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-wrap gap-2">
          {secondaryNav.map((item) => {
            const active = isActive(pathname, item);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${navItemClassName(
                  active
                )}`}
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