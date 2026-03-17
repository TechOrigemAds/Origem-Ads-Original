"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LandingCopy } from "@/lib/copy/landingCopy";
import type { SharedCopy } from "@/lib/copy/sharedCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";
import BrandMark from "@/components/shells/BrandMark";
import LocaleSwitcher from "@/components/shells/LocaleSwitcher";
import type { SiteLocale } from "@/lib/locale";

type MarketingHeaderProps = {
  authMode?: "modal" | "route";
  isAuthenticated?: boolean;
  landingNavbarCopy?: LandingCopy["navbar"];
  publicSharedCopy?: SharedCopy;
  currentLocale?: SiteLocale;
};

function resolveAuthHref(mode: "modal" | "route", intent: "login" | "signup"): string {
  if (mode === "modal") {
    return `/?auth=${intent}`;
  }

  return intent === "login" ? "/login" : "/signup";
}

function navClassName(active: boolean): string {
  return active
    ? "text-[var(--oa-ink-strong)]"
    : "text-[var(--oa-muted)] hover:text-[var(--oa-ink-strong)]";
}

export default function MarketingHeader({
  authMode = "modal",
  isAuthenticated = false,
  landingNavbarCopy,
  publicSharedCopy = sharedCopy,
  currentLocale = "pt-BR",
}: MarketingHeaderProps) {
  const pathname = usePathname();
  const navbarCopy = landingNavbarCopy;
  const productHref = pathname === "/" ? "#como-funciona" : "/#como-funciona";
  const plansHref = "/pricing";
  const loginHref = isAuthenticated ? "/dashboard" : resolveAuthHref(authMode, "login");
  const signupHref = isAuthenticated ? "/dashboard" : resolveAuthHref(authMode, "signup");

  return (
    <header className="oa-header-shell">
      <nav className="oa-container-marketing flex min-h-[76px] items-center justify-between gap-4 py-4">
        <BrandMark
          name={publicSharedCopy.brand.name}
          subtitle={publicSharedCopy.brand.subtitle}
        />

        <div className="hidden items-center gap-7 text-sm md:flex">
          <a href={productHref} className={navClassName(pathname === "/")}>
            {navbarCopy?.links[0]?.label ?? "Produto"}
          </a>
          <Link
            href={plansHref}
            className={navClassName(pathname === "/pricing")}
          >
            {navbarCopy?.links[1]?.label ?? publicSharedCopy.navigation.plans}
          </Link>
          <Link
            href={loginHref}
            data-auth-open={!isAuthenticated && authMode === "modal" ? "login" : undefined}
            data-auth-source={!isAuthenticated && authMode === "modal" ? "marketing-header-login" : undefined}
            className={navClassName(isAuthenticated ? pathname.startsWith("/dashboard") : pathname === "/login")}
          >
            {isAuthenticated
              ? publicSharedCopy.navigation.dashboard
              : navbarCopy?.loginLabel ?? "Entrar"}
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <LocaleSwitcher currentLocale={currentLocale} />
          <Link
            href={signupHref}
            data-auth-open={!isAuthenticated && authMode === "modal" ? "signup" : undefined}
            data-auth-source={!isAuthenticated && authMode === "modal" ? "marketing-header-signup" : undefined}
            className="oa-button-primary min-w-[170px] text-sm"
          >
            {isAuthenticated
              ? publicSharedCopy.actions.openDashboard
              : navbarCopy?.signupLabel ?? "Começar diagnóstico guiado"}
          </Link>
        </div>
      </nav>
    </header>
  );
}
