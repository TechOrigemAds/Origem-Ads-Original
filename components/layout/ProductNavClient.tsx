"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { productPrimaryNav, type SiteNavItem } from "@/lib/site/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type NavAccount = {
  email: string;
  displayName: string | null;
  planCode: "protecao" | "lucro";
  planLabel: string;
  hasActiveAccess: boolean;
};

type ProductNavProps = {
  mode?: "default" | "activation";
  account?: NavAccount | null;
};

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


function truncateEmail(email: string): string {
  const [localPart, domainPart = ""] = email.split("@");

  if (!domainPart) {
    return email.length > 18 ? `${email.slice(0, 15)}…` : email;
  }

  const shortLocal =
    localPart.length > 8 ? `${localPart.slice(0, 8)}…` : localPart;
  const shortDomain =
    domainPart.length > 10 ? `${domainPart.slice(0, 10)}…` : domainPart;

  return `${shortLocal}@${shortDomain}`;
}

function getAccountInitials(account: NavAccount): string {
  const source =
    account.displayName?.trim() || account.email.split("@")[0] || "OA";
  const parts = source
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

function getAccountName(account: NavAccount): string {
  const displayName = account.displayName?.trim();

  if (displayName) {
    return displayName;
  }

  return account.email.split("@")[0] || "Conta Origem Ads";
}

function buildProductNavItems(hasActiveAccess: boolean): SiteNavItem[] {
  const radarItem = productPrimaryNav.find((item) => item.href === "/dashboard/radar");
  const linksItem = productPrimaryNav.find(
    (item) => item.href === "/dashboard/tracking-links"
  );
  const readingItem = productPrimaryNav.find((item) => item.href === "/preview");
  const connectionsItem = productPrimaryNav.find((item) => item.href === "/connect-ads");

  if (!linksItem || !connectionsItem || (!hasActiveAccess && !readingItem) || (hasActiveAccess && !radarItem)) {
    throw new Error(
      "ProductNavClient: required productPrimaryNav items not found for access-based navigation."
    );
  }

  if (hasActiveAccess) {
    return [radarItem!, linksItem!, connectionsItem!];
  }

  return [readingItem!, linksItem!, connectionsItem!];
}

function parseNavAccount(value: unknown): NavAccount | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const email =
    typeof candidate.email === "string" ? candidate.email.trim() : "";
  const displayName =
    typeof candidate.displayName === "string"
      ? candidate.displayName
      : candidate.displayName === null
        ? null
        : null;
  const planCode =
    candidate.planCode === "lucro"
      ? "lucro"
      : candidate.planCode === "protecao"
        ? "protecao"
        : null;
  const planLabel =
    typeof candidate.planLabel === "string" ? candidate.planLabel.trim() : "";
  const hasActiveAccess = candidate.hasActiveAccess === true;

  if (!email || !planCode || !planLabel) {
    return null;
  }

  return {
    email,
    displayName,
    planCode,
    planLabel,
    hasActiveAccess,
  };
}

export default function ProductNavClient({
  mode = "default",
  account,
}: ProductNavProps) {
  const pathname = usePathname();
  const [resolvedAccount, setResolvedAccount] = useState<NavAccount | null>(
    account ?? null
  );
  const [isAccountLoading, setIsAccountLoading] = useState(account == null);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const accountMenuId = useId();

  useEffect(() => {
    setResolvedAccount(account ?? null);
    setIsAccountLoading(account == null);
  }, [account]);

  useEffect(() => {
    if (account) {
      return;
    }

    let cancelled = false;

    async function loadAccount() {
      try {
        const response = await fetch("/api/account/nav", {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        });

        if (!response.ok) {
          return;
        }

        const payload = (await response.json().catch(() => null)) as unknown;
        const parsed = parseNavAccount(payload);

        if (!cancelled && parsed) {
          setResolvedAccount(parsed);
        }
      } finally {
        if (!cancelled) {
          setIsAccountLoading(false);
        }
      }
    }

    void loadAccount();

    return () => {
      cancelled = true;
    };
  }, [account]);

  const brandHref =
    mode === "activation" ? "/dashboard/tracking-links/new" : "/dashboard";

  async function handleSignOut() {
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
    } finally {
      window.location.assign("/login");
    }
  }

  function closeAccountMenu() {
    setIsAccountMenuOpen(false);
  }

  function toggleAccountMenu() {
    setIsAccountMenuOpen((current) => !current);
  }

  useEffect(() => {
    if (!isAccountMenuOpen) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      const clickedButton = accountMenuButtonRef.current?.contains(target);
      const clickedMenu = accountMenuRef.current?.contains(target);

      if (!clickedButton && !clickedMenu) {
        closeAccountMenu();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeAccountMenu();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isAccountMenuOpen]);

  return (
    <div className="relative z-[80] mb-5 rounded-[18px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(16,16,16,0.96),rgba(11,11,11,0.94))] px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,184,0,0.24),transparent)]" />

      <div className="relative flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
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
          {buildProductNavItems(resolvedAccount?.hasActiveAccess === true).map((item) => {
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

        <div className="flex flex-wrap items-center justify-start gap-2 xl:justify-end">
          {resolvedAccount ? (
            <>
        <div className="relative">
                <button
                  ref={accountMenuButtonRef}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={isAccountMenuOpen}
                  aria-controls={accountMenuId}
                  aria-label="Abrir menu da conta"
                  title={truncateEmail(resolvedAccount.email)}
                  onClick={toggleAccountMenu}
                  className="flex min-w-[244px] max-w-[312px] items-center gap-3 rounded-[18px] border border-[#514532]/70 bg-[#171717]/90 px-3 py-2 text-left text-[#EDE7DA] shadow-[0_12px_32px_rgba(0,0,0,0.22)] transition-colors hover:border-[#6B5B43] hover:bg-[#1E1D1C]"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#1E7DD1,#0E4D8F)] text-xs font-semibold text-[#F3EAD8]">
                    {getAccountInitials(resolvedAccount)}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium leading-5 text-[#F3EAD8]">
                      {getAccountName(resolvedAccount)}
                    </span>
                    <span className="block truncate text-xs leading-4 text-[#D5C4AB]/68">
                      {resolvedAccount.planLabel}
                    </span>
                  </span>

                  <span
                    className={`text-lg leading-none text-white/78 transition-transform ${
                      isAccountMenuOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  >
                    ▾
                  </span>
                </button>

                {isAccountMenuOpen ? (
                  <div
                    id={accountMenuId}
                    ref={accountMenuRef}
                    role="menu"
                    aria-label="Menu da conta"
                    className="absolute right-0 top-[calc(100%+10px)] z-[120] w-[260px] max-w-[calc(100vw-32px)] rounded-[18px] border border-[#4A4A4A] bg-[#303030] p-2 text-[#F4F4F4] shadow-[0_24px_70px_rgba(0,0,0,0.5)]"
                  >

                    <Link
                      href="/paywall?entry=product_nav_upgrade"
                      role="menuitem"
                      onClick={closeAccountMenu}
                      className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
                    >
                      <span aria-hidden="true" className="w-5 text-center text-base">
                        ✧
                      </span>
                      <span>Upgrade plan</span>
                    </Link>

                    <Link
                      href="/help"
                      role="menuitem"
                      onClick={closeAccountMenu}
                      className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
                    >
                      <span aria-hidden="true" className="w-5 text-center text-base">
                        ◎
                      </span>
                      <span className="min-w-0 flex-1">Ajuda</span>
                      <span
                        aria-hidden="true"
                        className="text-xl leading-none text-white/78"
                      >
                        ›
                      </span>
                    </Link>

                    <div className="my-2 h-px bg-white/14" />

                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        closeAccountMenu();
                        void handleSignOut();
                      }}
                    >
                      <button
                        type="submit"
                        role="menuitem"
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-white transition-colors hover:bg-white/10"
                      >
                        <span aria-hidden="true" className="w-5 text-center text-base">
                          ↪
                        </span>
                        <span>Sair</span>
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              {isAccountLoading ? (
                <span className="rounded-full border border-[#514532]/50 bg-[#1C1B1B]/45 px-3 py-1.5 text-xs text-[#C9BBA2]/70">
                  Carregando conta...
                </span>
              ) : null}

              <Link
                href="/#planos"
                className="rounded-full border border-[#514532]/70 bg-[#1C1B1B]/70 px-3.5 py-2 text-sm font-medium text-[#D5C4AB]/85 transition-colors hover:border-[#6B5B43] hover:bg-[#1E1D1C] hover:text-[#EDE7DA]"
              >
                Planos
              </Link>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSignOut();
                }}
              >
                <button
                  type="submit"
                  className="rounded-full border border-[#514532]/70 bg-[#1C1B1B]/70 px-3.5 py-2 text-sm font-medium text-[#D5C4AB]/85 transition-colors hover:border-[#6B5B43] hover:bg-[#1E1D1C] hover:text-[#EDE7DA]"
                >
                  Sair
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
