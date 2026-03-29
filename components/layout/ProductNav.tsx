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
    ? "border-[#05d4f0]/30 bg-[#05d4f0]/10 text-[#9eefff]"
    : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white";
}

export default function ProductNav({ mode = "default" }: ProductNavProps) {
  const pathname = usePathname();

  const primaryNav =
    mode === "activation" ? activationPrimaryNav : productPrimaryNav;
  const secondaryNav =
    mode === "activation" ? activationSecondaryNav : productSecondaryNav;

  const brandHref = mode === "activation" ? "/setup" : "/dashboard";

  return (
    <div className="mb-5 rounded-[18px] border border-white/10 bg-[rgba(8,16,28,0.86)] px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Link
          href={brandHref}
          className="inline-flex min-w-0 items-center gap-3 text-white"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#05d4f0]/15 to-[#0077cc]/20">
            <Image
              src="/brand/origem-mark.png"
              alt="Origem Ads"
              width={36}
              height={36}
              priority={mode === "activation"}
              className="h-9 w-9 object-contain"
            />
          </span>

          <span className="truncate text-[15px] font-extrabold tracking-[0.01em] text-white">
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
              className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
            >
              Sair
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}