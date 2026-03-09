import type { SupabaseClient } from "@supabase/supabase-js";

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type ClickCaptureRecord = {
  tracking_link_id: string;
  tenant_id: string;
  click_id: string;
  ref_code: string;
  session_id: string | null;
  ip_hash: string | null;
  user_agent: string | null;
  referer: string | null;
  country: string | null;
  region: string | null;
  fbclid: string | null;
  gclid: string | null;
  ctwa_clid: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  query_params: Record<string, JsonValue>;
  metadata: Record<string, JsonValue>;
  clicked_at: string;
};

export function searchParamsToJson(searchParams: URLSearchParams): Record<string, JsonValue> {
  const output: Record<string, JsonValue> = {};

  for (const [key, value] of searchParams.entries()) {
    const previous = output[key];

    if (previous === undefined) {
      output[key] = value;
      continue;
    }

    if (Array.isArray(previous)) {
      output[key] = [...previous, value];
      continue;
    }

    output[key] = [previous, value];
  }

  return output;
}

export async function persistClickCapture(params: {
  supabase: SupabaseClient;
  record: ClickCaptureRecord;
}): Promise<{ ok: true } | { ok: false; error: Error }> {
  try {
    const { error } = await params.supabase.from("click_events").insert(params.record);

    if (error) {
      return {
        ok: false,
        error: new Error(error.message),
      };
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error : new Error("unknown capture error"),
    };
  }
}
