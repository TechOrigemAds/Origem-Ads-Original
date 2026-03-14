import Link from "next/link";
import { footerCopy } from "@/lib/copy/footerCopy";

export default function LandingFooter() {
  return (
    <footer className="relative z-10 border-t border-white/10 px-6 py-10">
      <div className="mx-auto flex w-full max-w-[1140px] flex-col items-start justify-between gap-3 text-sm text-slate-400 md:flex-row md:items-center">
        <p>{footerCopy.copyright}</p>
        <div className="flex items-center gap-6">
          <Link href="/pricing" className="transition-colors hover:text-white">
            {footerCopy.links.pricing}
          </Link>
          <Link
            href="/?auth=login"
            data-auth-open="login"
            data-auth-source="footer-login"
            className="transition-colors hover:text-white"
          >
            {footerCopy.links.login}
          </Link>
          <Link href="/help" className="transition-colors hover:text-white">
            {footerCopy.links.help}
          </Link>
        </div>
      </div>
    </footer>
  );
}