import { SupabaseClient } from "@supabase/supabase-js";
import { hashIp } from "@/lib/hash-ip";

export async function registerClickEvent({
  supabase,
  tenant_id,
  tracking_id,
  tracking_link_id,
  ad_id,
  user_agent,
  ip,
}: {
  supabase: SupabaseClient;
  tenant_id: string;
  tracking_id: string;
  tracking_link_id: string;
  ad_id: string;
  user_agent?: string | null;
  ip?: string | null;
}) {
  const ip_hash = ip ? hashIp(ip) : null;
  const nowIso = new Date().toISOString();

  const insertAttempts: Array<Record<string, unknown>> = [
    {
      tenant_id,
      tracking_link_id,
      ad_id,
      user_agent,
      ip_hash,
      clicked_at: nowIso,
      created_at: nowIso,
      metadata: {
        tracking_id,
      },
    },
    {
      tenant_id,
      tracking_link_id,
      ad_id,
      user_agent,
      ip_hash,
      clicked_at: nowIso,
      created_at: nowIso,
    },
    {
      tenant_id,
      tracking_link_id,
      user_agent,
      ip_hash,
      clicked_at: nowIso,
      created_at: nowIso,
    },
  ];

  let lastErrorMessage = "Unknown click_events insert error.";

  for (const payload of insertAttempts) {
    const { error } = await supabase.from("click_events").insert(payload);

    if (!error) {
      return { error: null };
    }

    lastErrorMessage = error.message;
  }

  return {
    error: {
      message: lastErrorMessage,
    },
  };
}
