import Link from "next/link";
import { DM_Sans, Syne } from "next/font/google";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_POST_AUTH_REDIRECT } from "@/lib/auth-redirect";
import LandingAuthModal from "@/components/landing/LandingAuthModal";
import "@/app/landing-theme.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-landing-body",
});

const syne = Syne({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-landing-display",
  weight: ["500", "600", "700", "800"],
});

export default async function PrimeiroLinkPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(DEFAULT_POST_AUTH_REDIRECT);
  }

  return (
    <main
      className={`${dmSans.variable} ${syne.variable} landing-theme relative isolate min-h-screen overflow-x-hidden bg-[var(--oa-bg)] font-[var(--font-landing-body)] text-[var(--oa-text-primary)]`}
    >
      <div className="absolute inset-0 -z-30 bg-[var(--oa-surface-lowest)]" />
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_center,color-mix(in_srgb,var(--oa-spotlight)_30%,transparent)_0%,transparent_26%),linear-gradient(180deg,var(--oa-surface-lowest)_0%,var(--oa-surface)_28%,var(--oa-surface-low)_72%,var(--oa-surface-lowest)_100%)]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--oa-spotlight)_14%,transparent)_0%,transparent_220px)]" />

      <header className="landing-header sticky inset-x-0 top-0 z-50">
        <nav className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="font-[var(--font-landing-display)] text-lg font-bold tracking-[-0.03em] text-[var(--oa-text-primary)]"
          >
            <span style={{ color: "var(--oa-amber)" }}>Origem</span> Ads
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/#planos"
              className="hidden rounded-xl border px-4 py-2 text-sm font-semibold transition-all hover:-translate-y-0.5 sm:inline-flex"
              style={{
                borderColor: "rgba(255,255,255,0.10)",
                background: "rgba(255,255,255,0.03)",
                color: "var(--oa-text-primary)",
              }}
            >
              Ver planos
            </Link>

            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="first-link-demo-navbar"
              className="landing-cta rounded-xl px-4 py-2.5 text-sm font-bold"
            >
              Criar minha conta
            </button>
          </div>
        </nav>
      </header>

      <div className="mx-auto max-w-[1152px] px-6 py-14 sm:px-6 lg:px-8 lg:py-20">
        <section className="grid gap-8 pb-20 pt-6 lg:grid-cols-[1fr_420px] lg:items-center lg:pb-24 lg:pt-10">
          <div>
            <div
              className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em]"
              style={{
                borderColor: "rgba(112,252,135,0.20)",
                background: "rgba(112,252,135,0.06)",
                color: "var(--oa-green)",
              }}
            >
              <span aria-hidden="true">●</span>
              Demonstração do primeiro link
            </div>

            <h1 className="mt-6 max-w-[760px] font-[var(--font-landing-display)] text-[2.8rem] font-extrabold leading-[0.96] tracking-[-0.06em] text-[var(--oa-text-primary)] sm:text-[3.8rem] lg:text-[5rem]">
              Veja como começa
              <br />
              seu <span style={{ color: "var(--oa-amber)" }}>primeiro link</span>
            </h1>

            <p
              className="mt-6 max-w-[560px] text-[15px] leading-relaxed sm:text-base lg:text-[1.08rem]"
              style={{ color: "var(--oa-text-secondary)" }}
            >
              Você cria um link simples, usa na campanha, no post ou no WhatsApp, e começa a ver com mais clareza o que merece atenção.
            </p>
          </div>

          <aside
            className="rounded-[24px] border p-6"
            style={{
              borderColor: "var(--oa-card-border)",
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-high) 68%, var(--oa-surface) 32%) 0%, var(--oa-surface-low) 100%)",
              boxShadow: "0 18px 46px rgba(0,0,0,0.30)",
            }}
          >
            <div className="mb-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--oa-green)]">
              <span className="h-2 w-2 rounded-full bg-[var(--oa-green)]" />
              Atualizando agora
            </div>

            <div className="space-y-3">
              {[
                ["instagram-produto-x", "847"],
                ["whatsapp-bio", "312"],
                ["stories-oferta", "196"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-xl border px-4 py-3"
                  style={{
                    borderColor: "rgba(81,69,50,0.12)",
                    background: "var(--oa-surface-high)",
                  }}
                >
                  <span className="text-xs font-semibold text-[var(--oa-text-secondary)]">
                    {label}
                  </span>
                  <span className="font-mono text-sm font-extrabold text-[var(--oa-amber)]">
                    {value}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              {(
                [
                  ["Instagram", "76%", false],
                  ["WhatsApp", "52%", false],
                  ["Stories", "33%", true],
                ] as [string, string, boolean][]
              ).map(([label, width, green]) => (
                <div key={label} className="flex items-center gap-3">
                  <span className="w-20 text-[11px] text-[var(--oa-text-secondary)]">
                    {label}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--oa-surface-highest)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width,
                        background: green ? "var(--oa-green)" : "var(--oa-amber)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </section>

        <section className="relative mb-24">
          <div className="pointer-events-none absolute inset-0 -z-10 rounded-[24px] bg-[linear-gradient(135deg,rgba(34,197,94,0.10),rgba(255,184,0,0.10))] blur-sm" />

          <div
            className="rounded-[24px] border p-8 lg:p-10"
            style={{
              borderColor: "var(--oa-card-border)",
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--oa-surface-low) 80%, black 20%) 0%, var(--oa-surface-low) 100%)",
            }}
          >
            <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex-1">
                <div className="mb-6 flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl"
                    style={{
                      background: "var(--oa-surface-highest)",
                      color: "var(--oa-amber)",
                    }}
                  >
                    ↗
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">Exemplo de link de rastreamento</h2>
                    <p className="text-xs text-[var(--oa-text-secondary)]">
                      Campanha: Instagram Produto X
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <div
                    className="flex min-h-[56px] flex-1 items-center rounded-xl border px-5 font-mono text-sm"
                    style={{
                      borderColor: "rgba(81,69,50,0.20)",
                      background: "var(--oa-surface-lowest)",
                      color: "var(--oa-primary-fixed-dim)",
                    }}
                  >
                    origemads.com/r/instagram-produto-x
                  </div>

                  <button
                    type="button"
                    className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-xl border px-5 text-sm font-bold transition-all hover:brightness-[1.04] active:scale-95"
                    style={{
                      borderColor: "rgba(81,69,50,0.20)",
                      background: "var(--oa-surface-highest)",
                      color: "var(--oa-text-primary)",
                    }}
                  >
                    Copiar exemplo
                  </button>
                </div>

                <p className="mt-4 max-w-[720px] text-sm leading-relaxed text-[var(--oa-text-secondary)]">
                  É assim que você começa a separar campanhas, anúncios, canais ou criativos. Um link para cada lugar que você quer acompanhar.
                </p>
              </div>

              <div
                className="min-w-[220px] rounded-[20px] border p-8 text-center"
                style={{
                  borderColor: "rgba(81,69,50,0.14)",
                  background: "var(--oa-surface-high)",
                }}
              >
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--oa-green-soft)] text-[var(--oa-green)]">
                  ✓
                </div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--oa-green)]">
                  Pronto para usar
                </span>
                <p className="mt-2 text-2xl font-black uppercase tracking-[-0.03em]">
                  Link pronto
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="mb-24 h-px bg-[linear-gradient(90deg,transparent,rgba(81,69,50,0.25),transparent)]" />

        <section className="mb-24">
          <div className="mb-12 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold tracking-[-0.04em]">O que acontece depois</h2>
              <p className="mt-2 text-sm text-[var(--oa-text-secondary)]">
                Primeiro você usa o link. Depois começa a primeira leitura.
              </p>
            </div>
            <span className="hidden text-[10px] uppercase tracking-[0.18em] text-[var(--oa-text-secondary)] lg:block">
              passo a passo
            </span>
          </div>

          <div className="grid grid-cols-1 gap-[2px] md:grid-cols-3">
            {[
              {
                step: "01.",
                title: "Use o link",
                body:
                  "Coloque esse link na campanha, no criativo, no post, na bio ou no botão que você quer acompanhar.",
              },
              {
                step: "02.",
                title: "Os cliques começam a chegar",
                body:
                  "Quando as pessoas entram por esse link, o sistema começa a registrar os primeiros sinais do que está acontecendo.",
              },
              {
                step: "03.",
                title: "A primeira leitura aparece",
                body:
                  "Fica mais claro o que observar, o que ajustar e o que pode valer mais investimento.",
              },
            ].map((item, index) => (
              <article
                key={item.step}
                className="p-8 transition-colors hover:bg-[var(--oa-surface-high)]"
                style={{
                  background: "var(--oa-surface-low)",
                  borderRadius:
                    index === 0
                      ? "16px 16px 0 0"
                      : index === 2
                        ? "0 0 16px 16px"
                        : "0",
                }}
              >
                <div className="font-mono text-5xl font-black text-[color-mix(in_srgb,var(--oa-outline-variant)_25%,transparent)]">
                  {item.step}
                </div>
                <h3 className="mt-5 text-lg font-extrabold tracking-[-0.02em]">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--oa-text-secondary)]">{item.body}</p>
                <div
                  className="mt-6 h-28 rounded-xl"
                  style={{ background: "var(--oa-surface-highest)" }}
                />
              </article>
            ))}
          </div>
        </section>

        <section className="mb-24 rounded-[24px] border bg-[var(--oa-surface-lowest)] p-8 lg:p-10" style={{ borderColor: "rgba(81,69,50,0.12)" }}>
          <div className="flex flex-col gap-10 lg:flex-row lg:items-center">
            <div className="max-w-[320px]">
              <h2 className="text-[2rem] font-extrabold leading-[1.02] tracking-[-0.05em]">
                Primeira
                <br />
                leitura
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[var(--oa-text-secondary)]">
                Você ainda não precisa do dashboard completo para entender a lógica. Primeiro vem o link. Depois vêm os sinais.
              </p>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                {
                  status: "Status 01",
                  title: "Observar",
                  body: "Ainda juntando os primeiros sinais.",
                  color: "var(--oa-primary-light)",
                },
                {
                  status: "Status 02",
                  title: "Ajustar",
                  body: "Já existe um padrão pedindo revisão.",
                  color: "var(--oa-amber)",
                },
                {
                  status: "Status 03",
                  title: "Aumentar",
                  body: "Sinal forte de que vale continuar.",
                  color: "var(--oa-green)",
                },
              ].map((item) => (
                <article
                  key={item.status}
                  className="rounded-2xl border p-6 transition-all hover:-translate-y-0.5"
                  style={{
                    borderColor: "rgba(81,69,50,0.12)",
                    background: "var(--oa-surface-high)",
                  }}
                >
                  <div className="mb-4 h-1 w-10 rounded-full" style={{ background: item.color }} />
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: item.color }}>
                    {item.status}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold tracking-[-0.02em]" style={{ color: item.color }}>
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--oa-text-secondary)]">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className="relative overflow-hidden rounded-[28px] border px-8 py-16 text-center lg:px-12 lg:py-20"
          style={{
            borderColor: "rgba(81,69,50,0.12)",
            background:
              "linear-gradient(160deg, var(--oa-surface-low) 0%, var(--oa-surface-lowest) 100%)",
          }}
        >
          <h2 className="text-[2.2rem] font-extrabold leading-[1.04] tracking-[-0.05em] sm:text-[2.8rem] lg:text-[3.6rem]">
            Agora você já entendeu
            <br />
            como começa.
          </h2>

          <p className="mx-auto mt-5 max-w-[560px] text-base leading-relaxed text-[var(--oa-text-secondary)]">
            O próximo passo é criar sua conta, usar seu primeiro link de verdade e ver sua primeira leitura aparecer.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <button
              type="button"
              data-auth-open="signup"
              data-auth-plan="protecao"
              data-auth-source="first-link-demo-cta"
              className="inline-flex items-center gap-2 rounded-xl px-7 py-4 text-sm font-bold"
              style={{
                background: "var(--oa-green)",
                color: "#003911",
              }}
            >
              Quero criar minha conta
              <span aria-hidden="true">→</span>
            </button>

            <Link
              href="/#planos"
              className="inline-flex items-center justify-center rounded-xl border px-7 py-4 text-xs font-bold uppercase tracking-[0.14em] text-[var(--oa-text-secondary)] transition-all hover:bg-[var(--oa-surface-high)]"
              style={{ borderColor: "rgba(81,69,50,0.40)" }}
            >
              Voltar e ver os planos
            </Link>
          </div>

          <p className="mt-10 text-[11px] uppercase tracking-[0.18em] text-[color-mix(in_srgb,var(--oa-text-secondary)_60%,transparent)]">
            Link → conversa → leitura → decisão
          </p>
        </section>
      </div>

      <footer className="mt-16 border-t border-[rgba(81,69,50,0.15)] bg-[var(--oa-surface-lowest)] px-6 py-10">
        <div className="mx-auto flex max-w-[1152px] flex-col items-center gap-4 text-center">
          <div className="flex flex-wrap justify-center gap-6 text-[11px] font-medium text-[var(--oa-text-secondary)]">
            <a href="#" className="transition-colors hover:text-[var(--oa-amber)]">
              Privacidade
            </a>
            <a href="#" className="transition-colors hover:text-[var(--oa-amber)]">
              Termos
            </a>
            <a href="#" className="transition-colors hover:text-[var(--oa-amber)]">
              Suporte
            </a>
          </div>

          <div className="text-sm font-extrabold text-[var(--oa-text-primary)]">Origem Ads</div>
          <p className="text-xs text-[color-mix(in_srgb,var(--oa-text-secondary)_50%,transparent)]">
            © 2026 Origem Ads. Clareza para decidir o que fazer com seus anúncios.
          </p>
        </div>
      </footer>

      <LandingAuthModal />
    </main>
  );
}
