"use server";

import { createClient } from "@/lib/supabase/server";

export async function markDashboardHandoffSeenAction() {
  const supabase = await createClient();

  const { error } = await supabase.rpc("mark_dashboard_handoff_seen");

  if (error) {
    throw new Error(`mark_dashboard_handoff_seen_failed: ${error.message}`);
  }
}

export async function dismissDashboardHandoffAction() {
  const supabase = await createClient();

  const { error } = await supabase.rpc("dismiss_dashboard_handoff");

  if (error) {
    throw new Error(`dismiss_dashboard_handoff_failed: ${error.message}`);
  }
}
