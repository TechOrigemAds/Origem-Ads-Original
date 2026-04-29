import Link from "next/link";

export default function LandingFooter() {
  return (
    <footer className="relative px-4 pb-6 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1120px]">
        <div
          className="overflow-hidden rounded-[24px] border px-5 py-4 sm:px-6"
          style={{
            borderColor:
              "color-mix(in srgb, var(--oa-outline-variant) 62%, transparent)",
            background:
              "linear-gradient(180deg, var(--oa-surface) 0%, var(--oa-surface-lowest) 100%)",
            boxShadow:
              "0 18px 42px rgba(0,0,0,0.22), inset 0 1px 0 color-mix(in srgb, var(--oa-spotlight) 30%, transparent)",
          }}
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Link
              href="/"
              className="shrink-0 font-[var(--font-landing-display)] text-lg font-bold tracking-[-0.03em] text-[var(--oa-text-primary)]"
            >
              <span style={{ color: "var(--oa-amber)" }}>Origem</span> Ads
            </Link>

            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs lg:justify-end"
              style={{ color: "var(--oa-text-muted)" }}
            >
              <p>© 2026 Origem Ads. Todos os direitos reservados.</p>

              <a
                href="mailto:contato@origemads.com.br"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                contato@origemads.com.br
              </a>

              <a
                href="/legal/privacy"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                Privacidade
              </a>

              <a
                href="/legal/terms"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                Termos
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}