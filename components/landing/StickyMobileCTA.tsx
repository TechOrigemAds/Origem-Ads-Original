"use client";

import { useEffect, useState } from "react";

export default function StickyMobileCTA() {
  const [scrolled, setScrolled] = useState(false);
  const [atPlanos, setAtPlanos] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem("sticky_closed") === "1";
  });

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 400);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = document.getElementById("planos");
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setAtPlanos(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem("sticky_closed", "1");
  }

  if (!scrolled || atPlanos || dismissed) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div
        className="flex items-center gap-3 px-4 py-4"
        style={{
          paddingBottom: "calc(1rem + env(safe-area-inset-bottom))",
          background: "rgba(9,9,11,0.94)",
          backdropFilter: "blur(14px)",
          borderTop: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <button
          type="button"
          data-auth-open="signup"
          data-auth-plan="protecao"
          data-auth-source="sticky-mobile-cta"
          className="landing-cta flex-1 cursor-pointer rounded-xl py-3.5 text-sm font-bold transition-transform duration-150 active:scale-[0.99]"
        >
          Ver minha primeira leitura
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fechar"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px]"
          style={{
            background: "rgba(255,255,255,0.07)",
            color: "rgba(229,226,225,0.60)",
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
