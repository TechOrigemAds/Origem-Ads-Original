import Link from "next/link";

const navLinks = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#precos", label: "Precos" },
  { href: "#depoimentos", label: "Depoimentos" },
];

export default function LandingNavbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#050b18]/80 backdrop-blur-xl">
      <nav className="mx-auto flex h-[68px] w-full max-w-[1140px] items-center justify-between px-5 md:px-7">
        <Link href="/" className="flex items-center gap-3 text-white">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-emerald-400">
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white" aria-hidden="true">
              <path d="M12 2L2 7l10 5 10-5-10-5zm0 7L2 14l10 5 10-5-10-5z" />
            </svg>
          </span>
          <span className="font-[var(--font-landing-display)] text-lg font-bold tracking-tight">
            <span className="text-blue-400">Origem</span> Ads
          </span>
        </Link>

        <ul className="hidden items-center gap-7 text-sm md:flex">
          {navLinks.map((item) => (
            <li key={item.href}>
              <a href={item.href} className="text-slate-300 transition-colors hover:text-white">
                {item.label}
              </a>
            </li>
          ))}
          <li>
            <Link
              href="/?auth=login"
              data-auth-open="login"
              data-auth-source="navbar-login"
              className="text-slate-300 transition-colors hover:text-white"
            >
              Entrar
            </Link>
          </li>
        </ul>

        <Link
          href="/?auth=signup"
          data-auth-open="signup"
          data-auth-source="navbar-signup"
          className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-600 hover:shadow-[0_10px_28px_rgba(59,130,246,0.4)]"
        >
          Comecar gratis
        </Link>
      </nav>
    </header>
  );
}
