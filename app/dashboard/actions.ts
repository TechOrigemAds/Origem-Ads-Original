"use server";

import { createClient } from "@/lib/supabase/server";

export async function markDashboardHandoffSeenAction() {
  const supabase = await createClient();

  const { error } = await supabase.rpc("mark_dashboard_handoff_seen");

  if (error) {
    throw new Error(`mark_dashboard_handoff_seen_failed: ${error.message}`);
  }
}
