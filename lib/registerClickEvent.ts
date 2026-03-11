import { SupabaseClient } from "@supabase/supabase-js";
import { hashIp } from "@/lib/hash-ip";

export async function registerClickEvent({
  supabase,
  tenant_id,
  tracking_id,
  campaign_id,
  ad_id,
  user_agent,
  ip,
}: {
  supabase: SupabaseClient<any, any, any>;
  tenant_id: string;
  tracking_id: string;
  campaign_id?: string | null;
  ad_id: string;
  user_agent?: string | null;
  ip?: string | null;
}) {
  const ip_hash = ip ? hashIp(ip) : null;
  return supabase.from("click_events").insert({
    tenant_id,
    tracking_link_id: tracking_id,
    campaign_id,
    ad_id,
    user_agent,
    ip_hash,
    clicked_at: new Date().toISOString(),
  });
}
