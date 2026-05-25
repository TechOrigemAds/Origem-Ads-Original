import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";

type LegalPageShellProps = {
  eyebrow?: string;
  title: string;
  description: string;
  updatedAt: string;
  children: ReactNode;
};

export default function LegalPageShell({
  eyebrow = "Documento público",
  title,
  description,
  updatedAt,
  children,
}: LegalPageShellProps) {
  return (
    <main className="landing-theme landing-selection min-h-screen bg-[var(--oa-bg)] text-[var(--oa-text-primary)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="landing-hero-glow absolute left-1/2 top-[-120px] h-[340px] w-[340px] -translate-x-1/2 rounded-full opacity-80" />
        <div className="absolute bottom-[-140px] right-[-80px] h-[280px] w-[280px] rounded-full bg-[var(--oa-amber-soft)] blur-3xl opacity-60" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-6 sm:px-8 lg:px-10">
        <header className="landing-header mb-8 rounded-[22px] border border-[var(--oa-card-border)] bg-[var(--oa-header-bg)] px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-3 text-[var(--oa-text-primary)]"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[var(--oa-card-border)] bg-[var(--oa-card)]">
                <Image
                  src="/brand/origem-logo-transparent-cropped.png"
                  alt="Origem Ads"
                  width={36}
                  height={36}
                  className="h-9 w-9 object-contain"
                  priority
                />
              </span>

              <span className="truncate text-[15px] font-extrabold tracking-[0.01em] text-[var(--oa-text-primary)]">
                Origem Ads
              </span>
            </Link>

            <nav className="flex flex-wrap gap-2">
              <Link
                href="/"
                className="rounded-full border border-[var(--oa-card-border)] bg-[var(--oa-card)] px-3.5 py-2 text-sm font-medium text-[var(--oa-text-secondary)] transition-colors hover:text-[var(--oa-text-primary)]"
              >
                Início
              </Link>
              <Link
                href="/#planos"
                className="rounded-full border border-[var(--oa-card-border)] bg-[var(--oa-card)] px-3.5 py-2 text-sm font-medium text-[var(--oa-text-secondary)] transition-colors hover:text-[var(--oa-text-primary)]"
              >
                Planos
              </Link>
              <Link
                href="/help"
                className="rounded-full border border-[var(--oa-card-border)] bg-[var(--oa-card)] px-3.5 py-2 text-sm font-medium text-[var(--oa-text-secondary)] transition-colors hover:text-[var(--oa-text-primary)]"
              >
                Ajuda
              </Link>
              <Link
                href="/login"
                className="landing-cta rounded-full px-3.5 py-2 text-sm font-semibold"
              >
                Entrar
              </Link>
            </nav>
          </div>
        </header>

        <section className="landing-hero-card mb-8 rounded-[28px] p-6 sm:p-8 lg:p-10">
          <div className="mb-6 flex flex-wrap items-center gap-3 text-sm text-[var(--oa-text-muted)]">
            <Link
              href="/"
              className="transition-colors hover:text-[var(--oa-text-primary)]"
            >
              Voltar para o site
            </Link>
            <span className="opacity-50">/</span>
            <Link
              href="/help"
              className="transition-colors hover:text-[var(--oa-text-primary)]"
            >
              Ir para ajuda
            </Link>
          </div>

          <div className="space-y-4">
            <span className="inline-flex rounded-full border border-[var(--oa-card-border)] bg-[var(--oa-amber-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--oa-primary-light)]">
              {eyebrow}
            </span>

            <div className="max-w-4xl space-y-3">
              <h1 className="text-3xl font-black tracking-tight text-[var(--oa-text-primary)] sm:text-4xl lg:text-5xl">
                {title}
              </h1>

              <p className="max-w-3xl text-sm leading-7 text-[var(--oa-text-secondary)] sm:text-base sm:leading-8">
                {description}
              </p>

              <p className="text-sm text-[var(--oa-text-muted)]">
                Última atualização: {updatedAt}
              </p>
            </div>
          </div>
        </section>

        <section className="landing-hero-card rounded-[28px] p-6 sm:p-8 lg:p-10">
          <div className="max-w-none space-y-10">{children}</div>
        </section>

        <footer className="mt-8 border-t border-[var(--oa-card-border)] py-8">
          <div className="flex flex-col gap-5 text-sm text-[var(--oa-text-muted)] sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Origem Ads. Todos os direitos reservados.</p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/help"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
              >
                Ajuda
              </Link>
              <Link
                href="/legal/terms"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
              >
                Termos de Uso
              </Link>
              <Link
                href="/legal/privacy"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
              >
                Política de Privacidade
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
