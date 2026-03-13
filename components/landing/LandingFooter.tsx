import Link from "next/link";

export default function LandingFooter() {
  return (
    <footer className="relative z-10 border-t border-white/10 px-6 py-10">
      <div className="mx-auto flex w-full max-w-[1140px] flex-col items-start justify-between gap-3 text-sm text-slate-400 md:flex-row md:items-center">
        <p>(c) 2026 Origem Ads. Todos os direitos reservados.</p>
        <div className="flex items-center gap-6">
          <Link href="/pricing" className="transition-colors hover:text-white">
            Planos
          </Link>
          <Link
            href="/?auth=login"
            data-auth-open="login"
            data-auth-source="footer-login"
            className="transition-colors hover:text-white"
          >
            Entrar
          </Link>
          <Link href="/help" className="transition-colors hover:text-white">
            Suporte
          </Link>
        </div>
      </div>
    </footer>
  );
}
