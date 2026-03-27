"use client";

import Link from "next/link";
import { useState } from "react";

export default function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/8 bg-[#030816]/88 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="font-[var(--font-landing-display)] text-lg font-bold tracking-tight text-white">
          <span className="text-amber-400">Origem</span> Ads
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          <a href="#como-funciona" className="text-sm text-slate-300 transition-colors hover:text-white">
            Como funciona
          </a>
          <a href="#planos" className="text-sm text-slate-300 transition-colors hover:text-white">
            Planos
          </a>
          <Link
            href="/?auth=login"
            data-auth-open="login"
            data-auth-source="navbar-login"
            className="text-sm text-slate-300 transition-colors hover:text-white"
          >
            Entrar
          </Link>
          <button
            type="button"
            data-auth-open="signup"
            data-auth-plan="protecao"
            data-auth-source="navbar-signup"
            className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-amber-300"
          >
            Ver primeira leitura
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-white md:hidden"
          aria-label="Abrir menu"
        >
          ☰
        </button>
      </nav>

      {open ? (
        <div className="border-t border-white/8 bg-[#030816] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-4">
            <a
              href="#como-funciona"
              className="text-sm text-slate-300 transition-colors hover:text-white"
              onClick={() => setOpen(false)}
            >
              Como funciona
            </a>
            <a
              href="#planos"
              className="text-sm text-slate-300 transition-colors hover:text-white"
              onClick={() => setOpen(false)}
            >
              Planos
            </a>
            <Link
              href="/?auth=login"
              data-auth-open="login"
              data-auth-source="navbar-login"
              className="text-sm text-slate-300 transition-colors hover:text-white"
              onClick={() => setOpen(false)}
            >
              Entrar
            </Link>
            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="navbar-signup"
              className="w-full rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950"
              onClick={() => setOpen(false)}
            >
              Ver primeira leitura
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
