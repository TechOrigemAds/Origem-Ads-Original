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
    <main className="min-h-screen bg-[#08101c] text-white">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-1/2 top-[-120px] h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[#05d4f0]/10 blur-3xl" />
        <div className="absolute bottom-[-120px] right-[-80px] h-[320px] w-[320px] rounded-full bg-[#0077cc]/10 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-6 sm:px-8 lg:px-10">
        <header className="mb-8 rounded-[22px] border border-white/10 bg-[rgba(8,16,28,0.86)] px-5 py-4 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-3 text-white"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#05d4f0]/15 to-[#0077cc]/20">
                <Image
                  src="/brand/origem-logo-transparent-cropped.png"
                  alt="Origem Ads"
                  width={36}
                  height={36}
                  className="h-9 w-9 object-contain"
                  priority
                />
              </span>

              <span className="truncate text-[15px] font-extrabold tracking-[0.01em] text-white">
                Origem Ads
              </span>
            </Link>

            <nav className="flex flex-wrap gap-2">
              <Link
                href="/"
                className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
              >
                Início
              </Link>
              <Link
                href="/pricing"
                className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
              >
                Planos
              </Link>
              <Link
                href="/help"
                className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
              >
                Ajuda
              </Link>
              <Link
                href="/login"
                className="rounded-full border border-[#05d4f0]/30 bg-[#05d4f0]/10 px-3.5 py-2 text-sm font-medium text-[#9eefff] transition-colors hover:border-[#05d4f0]/40 hover:bg-[#05d4f0]/15"
              >
                Entrar
              </Link>
            </nav>
          </div>
        </header>

        <section className="mb-8 rounded-[28px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-8 lg:p-10">
          <div className="mb-6 flex flex-wrap items-center gap-3 text-sm text-slate-300">
            <Link href="/" className="transition-colors hover:text-white">
              Voltar para o site
            </Link>
            <span className="text-slate-500">/</span>
            <Link href="/help" className="transition-colors hover:text-white">
              Ir para ajuda
            </Link>
          </div>

          <div className="space-y-4">
            <span className="inline-flex rounded-full border border-[#05d4f0]/20 bg-[#05d4f0]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#9eefff]">
              {eyebrow}
            </span>

            <div className="max-w-4xl space-y-3">
              <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
                {title}
              </h1>

              <p className="max-w-3xl text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
                {description}
              </p>

              <p className="text-sm text-slate-400">
                Última atualização: {updatedAt}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-[28px] border border-white/10 bg-[rgba(8,16,28,0.86)] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-8 lg:p-10">
          <div className="max-w-none space-y-10">{children}</div>
        </section>

        <footer className="mt-8 border-t border-white/10 py-8">
          <div className="flex flex-col gap-5 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Origem Ads. Todos os direitos reservados.</p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="/help" className="transition-colors hover:text-white">
                Ajuda
              </Link>
              <Link
                href="/legal/terms"
                className="transition-colors hover:text-white"
              >
                Termos de Uso
              </Link>
              <Link
                href="/legal/privacy"
                className="transition-colors hover:text-white"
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
