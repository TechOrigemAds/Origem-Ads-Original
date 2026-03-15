"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { landingCopy } from "@/lib/copy/landingCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";
import BrandMark from "@/components/shells/BrandMark";

type MarketingHeaderProps = {
  authMode?: "modal" | "route";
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
}: MarketingHeaderProps) {
  const pathname = usePathname();
  const productHref = pathname === "/" ? "#como-funciona" : "/#como-funciona";
  const plansHref = "/pricing";
  const loginHref = resolveAuthHref(authMode, "login");
  const signupHref = resolveAuthHref(authMode, "signup");

  return (
    <header className="oa-header-shell">
      <nav className="oa-container-marketing flex min-h-[76px] items-center justify-between gap-4 py-4">
        <BrandMark />

        <div className="hidden items-center gap-7 text-sm md:flex">
          <a href={productHref} className={navClassName(pathname === "/")}>
            Produto
          </a>
          <Link
            href={plansHref}
            className={navClassName(pathname === "/pricing")}
          >
            {sharedCopy.navigation.plans}
          </Link>
          <Link
            href={loginHref}
            data-auth-open={authMode === "modal" ? "login" : undefined}
            data-auth-source={authMode === "modal" ? "marketing-header-login" : undefined}
            className={navClassName(pathname === "/login")}
          >
            {landingCopy.navbar.loginLabel}
          </Link>
        </div>

        <Link
          href={signupHref}
          data-auth-open={authMode === "modal" ? "signup" : undefined}
          data-auth-source={authMode === "modal" ? "marketing-header-signup" : undefined}
          className="oa-button-primary min-w-[170px] text-sm"
        >
          {landingCopy.navbar.signupLabel}
        </Link>
      </nav>
    </header>
  );
}
