"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/dashboard/actions";
import { type SiteNavItem } from "@/lib/site/navigation";

type ProductNavProps = {
  mode?: "default" | "activation";
};

const defaultPrimaryNav: SiteNavItem[] = [
  {
    href: "/dashboard",
    label: "Painel",
    aliases: ["/dashboard"],
  },
  {
    href: "/dashboard/tracking-links",
    label: "Links",
    aliases: ["/dashboard/tracking-links"],
  },
  {
    href: "/preview",
    label: "Leitura",
    aliases: ["/preview", "/paywall", "/analyzing", "/dashboard/radar"],
  },
  {
    href: "/help",
    label: "Ajuda",
    aliases: ["/help"],
  },
];

const defaultSecondaryNav: SiteNavItem[] = [
  {
    href: "/pricing",
    label: "Planos",
    aliases: ["/pricing"],
  },
];

const activationPrimaryNav: SiteNavItem[] = [
  {
    href: "/dashboard/tracking-links/new",
    label: "Links",
    aliases: ["/dashboard/tracking-links"],
  },
  {
    href: "/preview",
    label: "Leitura",
    aliases: ["/preview", "/paywall", "/analyzing", "/dashboard/radar"],
  },
  {
    href: "/help",
    label: "Ajuda",
    aliases: ["/help"],
  },
];

const activationSecondaryNav: SiteNavItem[] = [
  {
    href: "/pricing",
    label: "Planos",
    aliases: ["/pricing"],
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
    ? "border-[#FFB800]/30 bg-[#FFB800]/10 text-[#FFE3A8] shadow-[0_0_0_1px_rgba(255,184,0,0.08)]"
    : "border-[#514532]/70 bg-[#171717]/80 text-[#D5C4AB]/85 hover:border-[#6B5B43] hover:bg-[#1E1D1C] hover:text-[#EDE7DA]";
}

export default function ProductNav({ mode = "default" }: ProductNavProps) {
  const pathname = usePathname();

  const primaryNav =
    mode === "activation" ? activationPrimaryNav : defaultPrimaryNav;
  const secondaryNav =
    mode === "activation" ? activationSecondaryNav : defaultSecondaryNav;

  const brandHref =
    mode === "activation" ? "/dashboard/tracking-links/new" : "/dashboard";

  return (
    <div className="mb-5 rounded-[18px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(16,16,16,0.96),rgba(11,11,11,0.94))] px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.24),transparent)]" />

      <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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

          <div className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold tracking-[0.01em] text-[#E5E2E1]">
              Origem Ads
            </span>
            <span className="block truncate text-[11px] uppercase tracking-[0.18em] text-[#D5C4AB]/55">
              Clareza para decidir
            </span>
          </div>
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
              className="rounded-full border border-[#514532]/70 bg-[#1C1B1B]/70 px-3.5 py-2 text-sm font-medium text-[#D5C4AB]/85 transition-colors hover:border-[#6B5B43] hover:bg-[#1E1D1C] hover:text-[#EDE7DA]"
            >
              Sair
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}