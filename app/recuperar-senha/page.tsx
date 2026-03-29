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

export default function RecuperarSenhaPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!email.trim()) {
      setErrorMessage("Preencha seu email para continuar.");
      setSuccessMessage(null);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const redirectTo = `${window.location.origin}/resetar-senha`;

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });

    if (error) {
      setErrorMessage(error.message);
      setSubmitting(false);
      return;
    }

    setSuccessMessage(
      "Enviamos um link para redefinir sua senha. Verifique seu email."
    );
    setSubmitting(false);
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
            <span className={authTheme.overline}>Recuperar senha</span>
            <h1 className={`mt-2 ${authTheme.heading}`}>Redefina seu acesso</h1>
            <p className={authTheme.body}>
              Digite seu email e enviaremos um link para criar uma nova senha.
            </p>
          </div>

          <form className="space-y-3" onSubmit={handleSubmit}>
            <div>
              <label className={authTheme.label}>Email</label>
              <input
                type="email"
                placeholder="seu@email.com"
                className={authTheme.field}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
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
              {submitting ? "Enviando..." : "Enviar link de recuperação"}
            </button>
          </form>

          <div className={authTheme.footerText}>
            Lembrou sua senha?{" "}
            <Link href="/login" className={authTheme.footerLink}>
              Entrar
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
