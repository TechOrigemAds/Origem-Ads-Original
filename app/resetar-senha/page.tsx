"use client";

import Link from "next/link";
import { DM_Sans, Syne } from "next/font/google";
import { useMemo, useState, type FormEvent } from "react";
import { authTheme } from "@/components/auth/authTheme";
import { sharedCopy } from "@/lib/copy/sharedCopy";
import { getSupabaseBrowserClient } from "@/lib/supabase";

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

export default function ResetarSenhaPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!password || !confirmPassword) {
      setErrorMessage("Preencha os dois campos para continuar.");
      setSuccessMessage(null);
      return;
    }

    if (password.length < 8) {
      setErrorMessage("A nova senha precisa ter pelo menos 8 caracteres.");
      setSuccessMessage(null);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("As senhas não coincidem.");
      setSuccessMessage(null);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setErrorMessage(error.message);
      setSubmitting(false);
      return;
    }

    setSuccessMessage("Senha atualizada com sucesso. Você já pode entrar.");
    setSubmitting(false);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  return (
    <main className={`${dmSans.variable} ${syne.variable} ${authTheme.shell}`}>
      <div aria-hidden="true" className={authTheme.shellGlowTop} />
      <div aria-hidden="true" className={authTheme.shellGlowRight} />

      <div className={authTheme.brandWrap}>
        <Link href="/" className={authTheme.brandLink}>
          <span className={authTheme.brandBadge}>OA</span>
          <span className={authTheme.brandText}>{sharedCopy.brand.name}</span>
        </Link>
      </div>

      <div className={authTheme.centerWrap}>
        <section className={authTheme.card}>
          <div className="mb-4">
            <span className={authTheme.overline}>Nova senha</span>
            <h1 className={`mt-2 ${authTheme.heading}`}>Defina sua nova senha</h1>
            <p className={authTheme.body}>
              Escolha uma senha nova para voltar ao seu acesso.
            </p>
          </div>

          <form className="space-y-3" onSubmit={handleSubmit}>
            <div>
              <label className={authTheme.label}>Nova senha</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Mínimo 8 caracteres"
                  className={authTheme.fieldWithTrailing}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${authTheme.inlineAction}`}
                >
                  {showPassword ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </div>

            <div>
              <label className={authTheme.label}>Confirmar senha</label>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Repita a nova senha"
                className={authTheme.field}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>

            {errorMessage ? <p className={authTheme.errorBox}>{errorMessage}</p> : null}

            {successMessage ? (
              <p className={authTheme.successBox}>{successMessage}</p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className={authTheme.primaryButton}
            >
              {submitting ? "Salvando..." : "Salvar nova senha"}
            </button>
          </form>

          <div className={authTheme.footerText}>
            <Link href="/login" className={authTheme.footerLink}>
              Voltar para entrar
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
