import Link from "next/link";
import { footerCopy } from "@/lib/copy/footerCopy";
import { sharedCopy } from "@/lib/copy/sharedCopy";

type LandingFooterProps = {
  isAuthenticated?: boolean;
};

export default function LandingFooter({
  isAuthenticated = false,
}: LandingFooterProps) {
  const accountHref = isAuthenticated ? "/dashboard" : "/?auth=login";
  const accountLabel = isAuthenticated ? sharedCopy.navigation.dashboard : footerCopy.links.login;

  return (
    <footer className="relative z-10 border-t border-[var(--oa-border)] px-6 py-10">
      <div className="mx-auto flex w-full max-w-[1140px] flex-col items-start justify-between gap-3 text-sm text-[var(--oa-muted)] md:flex-row md:items-center">
        <p>{footerCopy.copyright}</p>
        <div className="flex items-center gap-6">
          <Link href="/pricing" className="transition-colors hover:text-[var(--oa-ink-strong)]">
            {footerCopy.links.pricing}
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
            {footerCopy.links.help}
          </Link>
        </div>
      </div>
    </footer>
  );
}
