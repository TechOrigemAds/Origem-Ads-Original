import { toTrackingId } from "@/lib/integrations/core";

type SessionRow = {
  tracking_id: string;
  ad_id: string | null;
  expires_at: string | null;
};

type SelectQuery = {
  eq(column: string, value: string): SelectQuery;
  maybeSingle(): PromiseLike<{
    data: SessionRow | null;
    error: { message: string } | null;
  }>;
};

export type LookupTrackingSessionSupabaseClient = {
  from(table: string): {
    select(columns: string): SelectQuery;
  };
};

export type LookupTrackingSessionForWhatsappInput = {
  tenantId: string;
  trackingRef: string;
  supabase: LookupTrackingSessionSupabaseClient;
};

export type LookupTrackingSessionForWhatsappResult =
  | {
      ok: true;
      trackingId: string;
      adId: string | null;
      expiresAt: string | null;
    }
  | {
      ok: false;
      code:
        | "whatsapp_tracking_ref_invalid"
        | "whatsapp_tracking_not_found"
        | "whatsapp_tracking_expired"
        | "whatsapp_tracking_lookup_error";
    };

const SHORT_REF_RE = /^OA-[A-Z2-9]{5}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeShortRef(value: string): string | null {
  const normalized = value.trim().toUpperCase();
  return SHORT_REF_RE.test(normalized) ? normalized : null;
}

function isValidUUID(value: string): boolean {
  return UUID_RE.test(value);
}

export async function lookupTrackingSessionForWhatsapp(
  input: LookupTrackingSessionForWhatsappInput
): Promise<LookupTrackingSessionForWhatsappResult> {
  const { tenantId, trackingRef, supabase } = input;

  if (!tenantId || tenantId.trim().length === 0) {
    return { ok: false, code: "whatsapp_tracking_ref_invalid" };
  }

  if (!trackingRef || trackingRef.trim().length === 0) {
    return { ok: false, code: "whatsapp_tracking_ref_invalid" };
  }

  const shortRef = normalizeShortRef(trackingRef);
  const rawTrackingId = shortRef ? null : toTrackingId(trackingRef);
  const trackingId =
    rawTrackingId && isValidUUID(rawTrackingId) ? rawTrackingId : null;

  if (!shortRef && !trackingId) {
    return { ok: false, code: "whatsapp_tracking_ref_invalid" };
  }

  const baseQuery = supabase
    .from("tracking_sessions")
    .select("tracking_id, ad_id, expires_at")
    .eq("tenant_id", tenantId);

  const { data: session, error } = shortRef
    ? await baseQuery.eq("short_ref", shortRef).maybeSingle()
    : await baseQuery.eq("tracking_id", trackingId as string).maybeSingle();

  if (error) {
    return { ok: false, code: "whatsapp_tracking_lookup_error" };
  }

  if (!session) {
    return { ok: false, code: "whatsapp_tracking_not_found" };
  }

  if (
    session.expires_at &&
    new Date(session.expires_at).getTime() <= Date.now()
  ) {
    return { ok: false, code: "whatsapp_tracking_expired" };
  }

  return {
    ok: true,
    trackingId: session.tracking_id,
    adId: session.ad_id,
    expiresAt: session.expires_at,
  };
}
