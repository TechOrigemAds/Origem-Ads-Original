import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { registerClickEvent } from "@/lib/registerClickEvent";

export const runtime = "nodejs";

type TrackingLinkRow = Record<string, unknown>;

function toNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function sanitizeUuidNullable(value: unknown): string | null {
  const raw = toNullableString(value);
  if (!raw) return null;
  return isUuid(raw) ? raw : null;
}

function normalizePhone(value: unknown): string | null {
  const raw = toNullableString(value);

  if (!raw) return null;

  let digits = raw.replace(/\D/g, "");

  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  if (digits.length < 12 || digits.length > 13) {
    return null;
  }

  return digits;
}

function buildTrackingRef(trackingId: string): string {
  return `trk:${trackingId}`;
}

function buildConversationRef(trackingId: string, shortRef: string | null): string {
  return shortRef ?? buildTrackingRef(trackingId);
}

const SHORT_REF_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const SHORT_REF_SIZE = 5;

function generateShortRef(): string {
  const bytes = randomBytes(SHORT_REF_SIZE);
  let token = "";

  for (let index = 0; index < SHORT_REF_SIZE; index += 1) {
    token += SHORT_REF_ALPHABET[bytes[index] % SHORT_REF_ALPHABET.length];
  }

  return `OA-${token}`;
}

function isShortRefUniqueViolation(error: { code?: string; message?: string; details?: string } | null): boolean {
  if (!error || error.code !== "23505") return false;

  const haystack = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  return (
    haystack.includes("idx_tracking_sessions_tenant_short_ref_unique") ||
    haystack.includes("short_ref")
  );
}

function interpolateRef(
  message: string | null,
  trackingId: string,
  shortRef: string | null
): string | null {
  if (!message) return null;
  return message.replace(
    /\{ref\}/g,
    buildConversationRef(trackingId, shortRef)
  );
}

function addParamIfMissing(url: URL, key: string, value: string | null) {
  if (!value) return;
  if (!url.searchParams.has(key)) {
    url.searchParams.set(key, value);
  }
}

function buildWhatsappUrl(phoneNumber: string, message: string | null): URL {
  const url = new URL(`https://wa.me/${phoneNumber}`);
  if (message) url.searchParams.set("text", message);
  return url;
}

async function resolveAdIdForPublicRoute(params: {
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
  tenantId: string;
  trackingLinkId: string;
  adId: string | null;
  slug: string;
  destinationType: string;
  destinationUrl: string | null;
  phoneNumber: string | null;
}): Promise<{ adId: string | null; error: string | null }> {
  const {
    supabase,
    tenantId,
    trackingLinkId,
    adId,
    slug,
    destinationType,
    destinationUrl,
    phoneNumber,
  } = params;

  if (adId) {
    return { adId, error: null };
  }

  const fallbackDestination =
    destinationUrl ||
    (destinationType === "whatsapp" && phoneNumber
      ? `https://wa.me/${phoneNumber}`
      : null);

  if (!fallbackDestination) {
    return {
      adId: null,
      error: "tracking_link sem ad_id e sem destino para criar anuncio fallback",
    };
  }

  const generatedAdId = uuidv4();
  const adName = `Tracking ${slug}`.slice(0, 120);

  const { error: insertAdError } = await supabase.from("ads").insert({
    id: generatedAdId,
    tenant_id: tenantId,
    name: adName,
    destination_url: fallbackDestination,
    platform: "meta",
  });

  if (insertAdError) {
    return {
      adId: null,
      error: `falha ao criar anuncio fallback: ${insertAdError.message}`,
    };
  }

  const { error: updateLinkError } = await supabase
    .from("tracking_links")
    .update({ ad_id: generatedAdId, updated_at: new Date().toISOString() })
    .eq("id", trackingLinkId)
    .eq("tenant_id", tenantId);

  if (updateLinkError) {
    console.warn("tracking_link_ad_id_backfill_failed", {
      tracking_link_id: trackingLinkId,
      tenant_id: tenantId,
      ad_id: generatedAdId,
      error: updateLinkError.message,
    });
  }

  console.info("tracking_link_ad_id_backfilled", {
    tracking_link_id: trackingLinkId,
    tenant_id: tenantId,
    ad_id: generatedAdId,
  });

  return { adId: generatedAdId, error: null };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      return NextResponse.json(
        { error: "Configuracao de ambiente ausente no servidor." },
        { status: 500 }
      );
    }

    const { slug } = await params;

    if (!slug) {
      return NextResponse.json({ error: "slug obrigatorio" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("tracking_links")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Tracking link nao encontrado." },
        { status: 404 }
      );
    }

    const link = data as TrackingLinkRow;
    const isActive = link.active === true;

    if (!isActive) {
      return NextResponse.json({ error: "Tracking link inativo." }, { status: 403 });
    }

    const tenantId = toNullableString(link.tenant_id);
    const rawAdId = toNullableString(link.ad_id);
    const adId = sanitizeUuidNullable(link.ad_id);
    const trackingLinkId = toNullableString(link.id);
    const destinationType = toNullableString(link.destination_type) || "whatsapp";
    const phoneNumber = normalizePhone(link.phone_number);
    const destinationUrl = toNullableString(link.destination_url);
    const prefillTemplate = toNullableString(link.prefill_message);

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip =
      forwardedFor?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;

    const userAgent = request.headers.get("user-agent");
    const referrer = request.headers.get("referer");

    if (!tenantId || !trackingLinkId) {
      return NextResponse.json(
        { error: "Tracking link invalido (dados obrigatorios ausentes)." },
        { status: 400 }
      );
    }

    if (rawAdId && !adId) {
      console.warn("tracking_link_invalid_ad_id_ignored", {
        tracking_link_id: trackingLinkId,
        tenant_id: tenantId,
        slug,
        raw_ad_id: rawAdId,
      });
    }

    const resolvedAd = await resolveAdIdForPublicRoute({
      supabase,
      tenantId,
      trackingLinkId,
      adId,
      slug,
      destinationType,
      destinationUrl,
      phoneNumber,
    });

    if (resolvedAd.error || !resolvedAd.adId) {
      console.error("tracking_link_missing_ad_id_unresolved", {
        tracking_link_id: trackingLinkId,
        tenant_id: tenantId,
        slug,
        error: resolvedAd.error,
      });

      return NextResponse.json(
        { error: "Tracking link invalido (ad_id ausente)." },
        { status: 400 }
      );
    }

    const sessionBaseData = {
      tenant_id: tenantId,
      ad_id: resolvedAd.adId,
      utm_source:
        request.nextUrl.searchParams.get("utm_source") ||
        toNullableString(link.utm_source),
      utm_campaign:
        request.nextUrl.searchParams.get("utm_campaign") ||
        toNullableString(link.utm_campaign),
      gclid: request.nextUrl.searchParams.get("gclid"),
      fbclid: request.nextUrl.searchParams.get("fbclid"),
      ip_address: ip,
      user_agent: userAgent,
      referrer,
    };

    const MAX_SHORT_REF_RETRIES = 5;
    let trackingId: string | null = null;
    let shortRef: string | null = null;
    let persistedSession: { id: string; created_at: string | null } | null = null;
    let trackingSessionError: { code?: string; message?: string; details?: string } | null = null;

    for (let attempt = 1; attempt <= MAX_SHORT_REF_RETRIES; attempt += 1) {
      const candidateTrackingId = uuidv4();
      const candidateShortRef = generateShortRef();

      const { error: insertError, data: insertedSession } = await supabase
        .from("tracking_sessions")
        .insert({
          id: uuidv4(),
          ...sessionBaseData,
          tracking_id: candidateTrackingId,
          short_ref: candidateShortRef,
        })
        .select("id, created_at")
        .maybeSingle();

      if (!insertError) {
        trackingId = candidateTrackingId;
        shortRef = candidateShortRef;
        persistedSession = insertedSession;
        trackingSessionError = null;
        break;
      }

      trackingSessionError = insertError;

      if (isShortRefUniqueViolation(insertError) && attempt < MAX_SHORT_REF_RETRIES) {
        continue;
      }

      break;
    }

    if (trackingSessionError) {
      console.error("tracking_session_not_persisted", {
        tenant_id: tenantId,
        ad_id: resolvedAd.adId,
        tracking_id: trackingId,
        short_ref: shortRef,
        error: trackingSessionError.message,
      });

      return NextResponse.json(
        { error: "Falha ao registrar sessao de tracking." },
        { status: 500 }
      );
    }

    if (!trackingId || !persistedSession) {
      return NextResponse.json(
        { error: "Falha ao registrar sessao de tracking." },
        { status: 500 }
      );
    }

    const prefillMessage = interpolateRef(prefillTemplate, trackingId, shortRef);

    console.info("tracking_session_persisted", {
      tracking_id: trackingId,
      short_ref: shortRef,
      session_id: persistedSession.id,
    });

    const clickEventResult = await registerClickEvent({
      supabase,
      tenant_id: tenantId,
      tracking_id: trackingId,
      tracking_link_id: trackingLinkId,
      ad_id: resolvedAd.adId,
      user_agent: userAgent,
      ip,
    });

    if (clickEventResult.error) {
      console.error("click_event_not_persisted", {
        tracking_id: trackingId,
        error: clickEventResult.error.message,
      });
    }

    if (destinationType === "whatsapp") {
      if (!phoneNumber) {
        return NextResponse.json(
          { error: "Numero de WhatsApp invalido." },
          { status: 400 }
        );
      }

      const whatsappUrl = buildWhatsappUrl(phoneNumber, prefillMessage);
      return NextResponse.redirect(whatsappUrl.toString(), 302);
    }

    if (!destinationUrl) {
      return NextResponse.json(
        { error: "URL de destino nao configurada." },
        { status: 400 }
      );
    }

    let redirectUrl: URL;

    try {
      redirectUrl = new URL(destinationUrl);
    } catch {
      return NextResponse.json(
        { error: "URL de destino invalida." },
        { status: 400 }
      );
    }

    addParamIfMissing(redirectUrl, "tracking_id", trackingId);
    addParamIfMissing(redirectUrl, "utm_source", sessionBaseData.utm_source);
    addParamIfMissing(redirectUrl, "utm_campaign", sessionBaseData.utm_campaign);
    addParamIfMissing(redirectUrl, "gclid", sessionBaseData.gclid);
    addParamIfMissing(redirectUrl, "fbclid", sessionBaseData.fbclid);
    addParamIfMissing(redirectUrl, "utm_medium", toNullableString(link.utm_medium));
    addParamIfMissing(redirectUrl, "utm_content", toNullableString(link.utm_content));
    addParamIfMissing(redirectUrl, "utm_term", toNullableString(link.utm_term));

    return NextResponse.redirect(redirectUrl.toString(), 302);
  } catch (err) {
    console.error("TRACKING_FATAL_ERROR", err);

    return NextResponse.json(
      { error: "Erro interno no tracking." },
      { status: 500 }
    );
  }
}
