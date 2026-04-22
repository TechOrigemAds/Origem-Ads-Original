"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { productPrimaryNav, type SiteNavItem } from "@/lib/site/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type NavAccount = {
  email: string;
  displayName: string | null;
  planCode: "protecao" | "lucro";
  planLabel: string;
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

function badgeClassName(planCode: "protecao" | "lucro" | null): string {
  if (planCode === "lucro") {
    return "border-[#FFB800]/40 bg-[#FFB800]/12 text-[#FFE3A8] hover:border-[#FFB800]/55 hover:bg-[#FFB800]/16";
  }

  return "border-[#5C5140]/80 bg-[#211D18]/85 text-[#E7D8BC] hover:border-[#78684B] hover:bg-[#27211B]";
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
    candidate.planCode === "lucro" ? "lucro" : candidate.planCode === "protecao" ? "protecao" : null;
  const planLabel =
    typeof candidate.planLabel === "string" ? candidate.planLabel.trim() : "";

  if (!email || !planCode || !planLabel) {
    return null;
  }

  return {
    email,
    displayName,
    planCode,
    planLabel,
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
    mode === "activation" ? "/dashboard/tracking-links/new" : "/dashboard/radar";

  async function handleSignOut() {
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <div className="mb-5 rounded-[18px] border border-[#514532]/70 bg-[linear-gradient(180deg,rgba(16,16,16,0.96),rgba(11,11,11,0.94))] px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-5">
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
          {productPrimaryNav.map((item) => {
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
              <Link
                href="/pricing"
                className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${badgeClassName(
                  resolvedAccount.planCode
                )}`}
              >
                {resolvedAccount.planLabel}
              </Link>

              <details className="group relative">
                <summary className="list-none rounded-full border border-[#514532]/70 bg-[#1C1B1B]/70 px-3.5 py-2 text-sm font-medium text-[#EDE7DA] transition-colors hover:border-[#6B5B43] hover:bg-[#1E1D1C]">
                  <span className="inline-flex items-center gap-2">
                    <span className="max-w-[170px] truncate">
                      {truncateEmail(resolvedAccount.email)}
                    </span>
                    <span className="text-[#C7B08A] transition-transform group-open:rotate-180">
                      ▾
                    </span>
                  </span>
                </summary>

                <div className="absolute right-0 top-[calc(100%+10px)] z-30 min-w-[260px] rounded-2xl border border-[#514532]/80 bg-[#111111]/98 p-2 shadow-[0_24px_60px_rgba(0,0,0,0.38)]">
                  <div className="rounded-[14px] border border-[#2D261E] bg-[#171717]/90 px-3 py-3">
                    {resolvedAccount.displayName ? (
                      <p className="truncate text-sm font-semibold text-[#F3EAD8]">
                        {resolvedAccount.displayName}
                      </p>
                    ) : null}

                    <p className="truncate text-sm text-[#D5C4AB]/82">
                      {resolvedAccount.email}
                    </p>

                    <div className="mt-2 inline-flex rounded-full border border-[#514532]/70 bg-[#1D1915] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E7D8BC]">
                      Plano atual · {resolvedAccount.planLabel}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col gap-1">
                    <Link
                      href="/pricing"
                      className="rounded-xl px-3 py-2 text-sm text-[#EDE7DA] transition-colors hover:bg-[#1C1B1B] hover:text-[#FFF4DE]"
                    >
                      Ver planos
                    </Link>

                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void handleSignOut();
                      }}
                    >
                      <button
                        type="submit"
                        className="w-full rounded-xl px-3 py-2 text-left text-sm text-[#D5C4AB]/88 transition-colors hover:bg-[#1C1B1B] hover:text-[#FFF4DE]"
                      >
                        Sair
                      </button>
                    </form>
                  </div>
                </div>
              </details>
            </>
          ) : (
            <>
              {isAccountLoading ? (
                <span className="rounded-full border border-[#514532]/50 bg-[#1C1B1B]/45 px-3 py-1.5 text-xs text-[#C9BBA2]/70">
                  Carregando conta...
                </span>
              ) : null}

              <Link
                href="/pricing"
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
