"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/dashboard/actions";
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
    ? "border-[#FFB800]/25 bg-[#FFB800]/10 text-[#FFDCA1]"
    : "border-[#514532]/70 bg-[#1C1B1B]/70 text-[#D5C4AB]/85 hover:border-[#6B5B43] hover:text-[#E5E2E1]";
}

export default function ProductNav({ mode = "default" }: ProductNavProps) {
  const pathname = usePathname();

  const primaryNav =
    mode === "activation" ? activationPrimaryNav : productPrimaryNav;
  const secondaryNav =
    mode === "activation" ? activationSecondaryNav : productSecondaryNav;

  const brandHref = mode === "activation" ? "/setup" : "/dashboard";

  return (
    <div className="mb-5 rounded-[18px] border border-[#514532]/70 bg-[rgba(14,14,14,0.92)] px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Link
          href={brandHref}
          className="inline-flex min-w-0 items-center gap-3 text-[#E5E2E1]"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[#514532]/70 bg-gradient-to-br from-[#FFB800]/18 to-[#6B4E16]/18">
            <Image
              src="/brand/origem-logo-transparent-cropped.png"
              alt="Origem Ads"
              width={36}
              height={36}
              priority={mode === "activation"}
              className="h-9 w-9 object-contain"
            />
          </span>

          <span className="truncate text-[15px] font-extrabold tracking-[0.01em] text-[#E5E2E1]">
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

          <form action={signOutAction}>
            <button
              type="submit"
              className="rounded-full border border-[#514532]/70 bg-[#1C1B1B]/70 px-3.5 py-2 text-sm font-medium text-[#D5C4AB]/85 transition-colors hover:border-[#6B5B43] hover:text-[#E5E2E1]"
            >
              Sair
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
