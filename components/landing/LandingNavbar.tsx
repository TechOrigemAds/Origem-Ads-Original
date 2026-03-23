"use client";

import Link from "next/link";
import { useState } from "react";
import { landingCopy } from "@/lib/copy/landingCopy";

export default function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#050b18]/90 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 w-full max-w-[1100px] items-center justify-between px-4 sm:px-5 md:px-6">
        <Link href="/" className="flex items-center gap-3 text-white">
          <span className="font-[var(--font-landing-display)] text-lg font-bold tracking-tight">
            <span className="text-blue-400">Origem</span> Ads
          </span>
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          {(landingCopy.navbar.links ?? []).map((item) => (
            <a
              key={item?.href ?? ""}
              href={item?.href ?? ""}
              className="text-sm text-slate-300 transition-colors hover:text-white"
            >
              {item?.label ?? ""}
            </a>
          ))}

          <Link
            href="/?auth=login"
            data-auth-open="login"
            data-auth-source="navbar-login"
            className="text-sm text-slate-300 transition-colors hover:text-white"
          >
            {landingCopy.navbar?.loginLabel ?? ""}
          </Link>

          <button
            type="button"
            data-auth-open="signup"
            data-auth-source="navbar-signup"
            className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-600 hover:shadow-[0_10px_28px_rgba(59,130,246,0.4)]"
          >
            {landingCopy.navbar?.signupLabel ?? ""}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-white md:hidden"
          aria-label="Abrir menu"
        >
          ☰
        </button>
      </nav>

      {open ? (
        <div className="border-t border-white/10 bg-[#050b18] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-4">
            {(landingCopy.navbar.links ?? []).map((item) => (
              <a
                key={item?.href ?? ""}
                href={item?.href ?? ""}
                className="text-sm text-slate-300 transition-colors hover:text-white"
                onClick={() => setOpen(false)}
              >
                {item?.label ?? ""}
              </a>
            ))}

            <Link
              href="/?auth=login"
              data-auth-open="login"
              data-auth-source="navbar-login"
              className="text-sm text-slate-300 transition-colors hover:text-white"
              onClick={() => setOpen(false)}
            >
              {landingCopy.navbar?.loginLabel ?? ""}
            </Link>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-source="navbar-signup"
              className="w-full rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white"
              onClick={() => setOpen(false)}
            >
              {landingCopy.navbar?.signupLabel ?? ""}
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}