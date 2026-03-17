"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { AccountDeletionPlan } from "@/lib/account-deletion";

type DeleteAccountPanelProps = {
  plan: AccountDeletionPlan;
};

type DeleteAccountResponse = {
  ok?: boolean;
  error?: string;
  redirectTo?: string;
};

export default function DeleteAccountPanel({ plan }: DeleteAccountPanelProps) {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setPending(true);
    setError(null);

    const response = await fetch("/api/account/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        confirmation,
      }),
    });

    const payload = (await response.json().catch(() => null)) as DeleteAccountResponse | null;

    if (!response.ok) {
      setError(payload?.error ?? "Nao foi possivel excluir a conta.");
      setPending(false);
      return;
    }

    await supabase.auth.signOut();
    router.push(payload?.redirectTo ?? "/");
    router.refresh();
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={!plan.supported}
        className="rounded-full border border-[rgba(194,65,12,0.24)] bg-[rgba(194,65,12,0.14)] px-4 py-2 text-sm font-semibold text-[#9a3412] transition hover:border-[rgba(194,65,12,0.34)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        Excluir minha conta
      </button>

      {!plan.supported ? (
        <p className="mt-3 text-sm text-[#9a3412]">{plan.supportMessage}</p>
      ) : null}

      {confirmOpen ? (
        <div className="mt-5 rounded-[24px] border border-[rgba(194,65,12,0.22)] bg-white/90 p-5 shadow-[0_18px_44px_rgba(15,23,40,0.08)]">
          <h3 className="text-lg font-semibold text-[var(--oa-ink-strong)]">
            Confirmar exclusao
          </h3>
          <p className="mt-3 text-sm text-[var(--oa-ink)]">
            Esta acao e irreversivel. Digite <strong>{plan.confirmationPhrase}</strong> para continuar.
          </p>
          <input
            type="text"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            className="mt-4 w-full rounded-2xl border border-[var(--oa-border-strong)] bg-white px-4 py-3 text-sm text-[var(--oa-ink-strong)]"
            placeholder={plan.confirmationPhrase}
            autoComplete="off"
            spellCheck={false}
          />

          {error ? <p className="mt-3 text-sm text-[#9a3412]">{error}</p> : null}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                setConfirmation("");
                setError(null);
              }}
              className="oa-button-secondary px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={pending || confirmation.trim() !== plan.confirmationPhrase}
              className="rounded-full border border-[rgba(194,65,12,0.24)] bg-[rgba(194,65,12,0.14)] px-4 py-2 text-sm font-semibold text-[#9a3412] transition hover:border-[rgba(194,65,12,0.34)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "Excluindo..." : "Excluir minha conta"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
