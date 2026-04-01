"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RefreshSnapshotButton() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        setRefreshing(true);
        router.refresh();
      }}
      className="control-room-button-secondary rounded-xl px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.14em]"
      disabled={refreshing}
    >
      {refreshing ? "Atualizando..." : "Atualizar snapshot"}
    </button>
  );
}
