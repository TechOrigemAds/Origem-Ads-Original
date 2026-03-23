"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function parseCheckbox(value: FormDataEntryValue | null): boolean {
  return value === "on";
}

export async function saveIntegrationReadinessAction(formData: FormData) {
  const supabase = await createClient();

  const has_ad_account = parseCheckbox(formData.get("has_ad_account"));
  const has_pixel = parseCheckbox(formData.get("has_pixel"));
  const has_whatsapp_sales = parseCheckbox(formData.get("has_whatsapp_sales"));
  const has_order_tracking = parseCheckbox(formData.get("has_order_tracking"));
  const has_admin_access = parseCheckbox(formData.get("has_admin_access"));

  const { data, error } = await supabase.rpc("save_integration_readiness", {
    p_has_ad_account: has_ad_account,
    p_has_pixel: has_pixel,
    p_has_whatsapp_sales: has_whatsapp_sales,
    p_has_order_tracking: has_order_tracking,
    p_has_admin_access: has_admin_access,
  });

  if (error) {
    throw new Error(`save_integration_readiness_failed: ${error.message}`);
  }

  const integrationStatus = typeof data === "string" ? data : "not_ready";
  redirect(`/onboarding/insight?integration_status=${integrationStatus}`);
}
