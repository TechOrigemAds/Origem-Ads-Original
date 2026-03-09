"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = {
  label: string;
  href: string;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Conexoes de Midia", href: "/dashboard/ads" },
  { label: "Criar Anuncio", href: "/dashboard/ads/create" },
  { label: "Tracking Links", href: "/dashboard/tracking-links" },
];

function isActivePath(pathname: string, href: string): boolean {
  if (pathname === href) {
    return true;
  }

  if (href === "/dashboard") {
    return false;
  }

  return pathname.startsWith(`${href}/`);
}

export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-slate-950/90 p-4 backdrop-blur md:p-5">
      <div className="mb-5 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Origem Ads</p>
        <h2 className="mt-1 text-lg font-semibold text-white">Tracking Foundation</h2>
      </div>

      <nav className="grid grid-cols-2 gap-2 md:grid-cols-1">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  : "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400 md:block">
        Rota publica de tracking e webhook deterministico ativos.
      </div>
    </div>
  );
}
