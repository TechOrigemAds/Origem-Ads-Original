import Link from "next/link";

export default function LandingFooter() {
  return (
    <footer className="relative px-4 pb-8 pt-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1120px]">
        <div
          className="overflow-hidden rounded-[28px] border px-5 py-8 sm:px-8 sm:py-10"
          style={{
            borderColor: "rgba(255,255,255,0.08)",
            background:
              "linear-gradient(180deg, rgba(24,24,27,0.94) 0%, rgba(9,9,11,0.98) 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
          }}
        >
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-md">
              <Link
                href="/"
                className="font-[var(--font-landing-display)] text-xl font-bold tracking-[-0.03em] text-[var(--oa-text-primary)]"
              >
                <span style={{ color: "var(--oa-amber)" }}>Origem</span> Ads
              </Link>

              <p
                className="mt-3 text-sm leading-relaxed"
                style={{ color: "var(--oa-text-secondary)" }}
              >
                Veja quais anúncios trazem clientes — e quais estão queimando
                dinheiro.
              </p>
            </div>

            <div className="grid gap-8 sm:grid-cols-3 sm:gap-10">
              <div>
                <h3
                  className="text-xs font-bold uppercase tracking-[0.16em]"
                  style={{ color: "var(--oa-text-muted)" }}
                >
                  Produto
                </h3>

                <div className="mt-4 flex flex-col gap-3">
                  <a
                    href="#como-funciona"
                    className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
                    style={{ color: "var(--oa-text-secondary)" }}
                  >
                    Como funciona
                  </a>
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
                    Perguntas frequentes
                  </a>
                </div>
              </div>

              <div>
                <h3
                  className="text-xs font-bold uppercase tracking-[0.16em]"
                  style={{ color: "var(--oa-text-muted)" }}
                >
                  Acesso
                </h3>

                <div className="mt-4 flex flex-col gap-3">
                  <Link
                    href="/?auth=login"
                    data-auth-open="login"
                    data-auth-source="footer-login"
                    className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
                    style={{ color: "var(--oa-text-secondary)" }}
                  >
                    Entrar
                  </Link>

                  <button
                    type="button"
                    data-auth-open="signup"
                    data-auth-plan="protecao"
                    data-auth-source="footer-signup"
                    className="w-fit text-left text-sm font-semibold transition-colors hover:text-[var(--oa-text-primary)]"
                    style={{ color: "var(--oa-amber)" }}
                  >
                    Ver primeira leitura
                  </button>
                </div>
              </div>

              <div>
                <h3
                  className="text-xs font-bold uppercase tracking-[0.16em]"
                  style={{ color: "var(--oa-text-muted)" }}
                >
                  Contato
                </h3>

                <div className="mt-4 flex flex-col gap-3">
                  <a
                    href="mailto:contato@origemads.com.br"
                    className="text-sm transition-colors hover:text-[var(--oa-text-primary)]"
                    style={{ color: "var(--oa-text-secondary)" }}
                  >
                    contato@origemads.com.br
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div
            className="mt-8 flex flex-col gap-3 border-t pt-5 text-xs sm:flex-row sm:items-center sm:justify-between"
            style={{
              borderColor: "rgba(255,255,255,0.06)",
              color: "var(--oa-text-muted)",
            }}
          >
            <p>© {new Date().getFullYear()} Origem Ads. Todos os direitos reservados.</p>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#"
                className="transition-colors hover:text-[var(--oa-text-primary)]"
                style={{ color: "var(--oa-text-muted)" }}
              >
                Privacidade
              </a>
              <a
                href="#"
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