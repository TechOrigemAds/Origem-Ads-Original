"use client";

import Link from "next/link";
import { useState } from "react";

export default function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="landing-header fixed inset-x-0 top-0 z-50">
      <nav className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="font-[var(--font-landing-display)] text-lg font-bold tracking-[-0.03em] text-[var(--oa-text-primary)]"
        >
          <span style={{ color: "var(--oa-amber)" }}>Origem</span> Ads
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          <a
            href="#planos"
            className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
            style={{ color: "var(--oa-text-secondary)" }}
          >
            Planos
          </a>

          <a
            href="#faq"
            className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
            style={{ color: "var(--oa-text-secondary)" }}
          >
            FAQ
          </a>

          <Link
            href="/?auth=login"
            data-auth-open="login"
            data-auth-source="navbar-login"
            className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
            style={{ color: "var(--oa-text-secondary)" }}
          >
            Entrar
          </Link>

          <button
            type="button"
            data-auth-open="signup"
            data-auth-plan="protecao"
            data-auth-source="navbar-signup"
            className="landing-cta cursor-pointer rounded-xl px-4 py-2.5 text-sm font-bold transition-transform duration-150 active:scale-[0.99]"
          >
            Ver primeira leitura
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border md:hidden"
          style={{
            borderColor: "rgba(255,255,255,0.10)",
            background: "rgba(255,255,255,0.03)",
            color: "var(--oa-text-primary)",
          }}
          aria-label="Abrir menu"
          aria-expanded={open}
        >
          <span className="relative block h-4 w-4">
            <span
              className={`absolute left-0 top-[2px] h-[1.5px] w-4 rounded-full bg-current transition-all ${
                open ? "top-[7px] rotate-45" : ""
              }`}
            />
            <span
              className={`absolute left-0 top-[7px] h-[1.5px] w-4 rounded-full bg-current transition-all ${
                open ? "opacity-0" : ""
              }`}
            />
            <span
              className={`absolute left-0 top-[12px] h-[1.5px] w-4 rounded-full bg-current transition-all ${
                open ? "top-[7px] -rotate-45" : ""
              }`}
            />
          </span>
        </button>
      </nav>

      {open ? (
        <div
          className="border-t px-4 py-4 md:hidden"
          style={{
            borderColor: "rgba(255,255,255,0.08)",
            background: "rgba(9,9,11,0.98)",
          }}
        >
          <div className="flex flex-col gap-4">
            <a
              href="#planos"
              className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
              style={{ color: "var(--oa-text-secondary)" }}
              onClick={() => setOpen(false)}
            >
              Planos
            </a>

            <a
              href="#faq"
              className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
              style={{ color: "var(--oa-text-secondary)" }}
              onClick={() => setOpen(false)}
            >
              FAQ
            </a>

            <Link
              href="/?auth=login"
              data-auth-open="login"
              data-auth-source="navbar-login"
              className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
              style={{ color: "var(--oa-text-secondary)" }}
              onClick={() => setOpen(false)}
            >
              Entrar
            </Link>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="navbar-signup"
              className="landing-cta w-full cursor-pointer rounded-xl px-4 py-3 text-sm font-bold transition-transform duration-150 active:scale-[0.99]"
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
