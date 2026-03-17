"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type LogoutButtonProps = {
  label: string;
};

export default function LogoutButton({ label }: LogoutButtonProps) {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    setPending(true);
    setError(null);

    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      setError("Nao foi possivel encerrar a sessao agora.");
      setPending(false);
      return;
    }

    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={pending}
        className="oa-button-secondary px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Saindo..." : label}
      </button>
      {error ? <p className="text-sm text-[#9a3412]">{error}</p> : null}
    </div>
  );
}
