import Link from "next/link";
import type { FooterCopy } from "@/lib/copy/footerCopy";
import { footerCopy } from "@/lib/copy/footerCopy";
import type { SharedCopy } from "@/lib/copy/sharedCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";

type LandingFooterProps = {
  isAuthenticated?: boolean;
  publicSharedCopy?: SharedCopy;
  publicFooterCopy?: FooterCopy;
};

export default function LandingFooter({
  isAuthenticated = false,
  publicSharedCopy = sharedCopy,
  publicFooterCopy = footerCopy,
}: LandingFooterProps) {
  const accountHref = isAuthenticated ? "/dashboard" : "/?auth=login";
  const accountLabel = isAuthenticated
    ? publicSharedCopy.navigation.dashboard
    : publicFooterCopy.links.login;

  return (
    <footer className="relative z-10 border-t border-[var(--oa-border)] px-6 py-10">
      <div className="mx-auto flex w-full max-w-[1140px] flex-col items-start justify-between gap-3 text-sm text-[var(--oa-muted)] md:flex-row md:items-center">
        <p>{publicFooterCopy.copyright}</p>
        <div className="flex items-center gap-6">
          <Link href="/pricing" className="transition-colors hover:text-[var(--oa-ink-strong)]">
            {publicFooterCopy.links.pricing}
          </Link>
          <Link
            href={accountHref}
            data-auth-open={!isAuthenticated ? "login" : undefined}
            data-auth-source={!isAuthenticated ? "footer-login" : undefined}
            className="transition-colors hover:text-[var(--oa-ink-strong)]"
          >
            {accountLabel}
          </Link>
          <Link href="/help" className="transition-colors hover:text-[var(--oa-ink-strong)]">
            {publicFooterCopy.links.help}
          </Link>
        </div>
      </div>
    </footer>
  );
}
