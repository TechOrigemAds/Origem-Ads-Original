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
      className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-xs font-medium uppercase tracking-[0.12em] text-cyan-200 hover:bg-cyan-500/20"
      disabled={refreshing}
    >
      {refreshing ? "Refreshing..." : "Refresh Snapshot"}
    </button>
  );
}

