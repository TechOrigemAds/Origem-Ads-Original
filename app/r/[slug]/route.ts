import { NextRequest, NextResponse } from "next/server";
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

function interpolateRef(message: string | null, trackingId: string): string | null {
  if (!message) return null;
  return message.replace(/\{ref\}/g, trackingId);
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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      return NextResponse.json(
        { error: "Configuração de ambiente ausente no servidor." },
        { status: 500 }
      );
    }

    const { slug } = await params;

    if (!slug) {
      return NextResponse.json({ error: "slug obrigatório" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("tracking_links")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Tracking link não encontrado." },
        { status: 404 }
      );
    }

    const link = data as TrackingLinkRow;
    const isActive = link.active === true;

    if (!isActive) {
      return NextResponse.json(
        { error: "Tracking link inativo." },
        { status: 403 }
      );
    }

    const trackingId = uuidv4();
    const tenantId = toNullableString(link.tenant_id);
    const adId = toNullableString(link.ad_id);
    const trackingLinkId = toNullableString(link.id);
    const destinationType = toNullableString(link.destination_type) || "whatsapp";
    const phoneNumber = normalizePhone(link.phone_number);
    const destinationUrl = toNullableString(link.destination_url);
    const prefillMessage = interpolateRef(
      toNullableString(link.prefill_message),
      trackingId
    );

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip =
      forwardedFor?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;

    const userAgent = request.headers.get("user-agent");
    const referrer = request.headers.get("referer");

    if (!tenantId || !trackingLinkId || !adId) {
      return NextResponse.json(
        { error: "Tracking link inválido (dados obrigatórios ausentes)." },
        { status: 400 }
      );
    }

    const sessionData = {
      id: uuidv4(),
      tenant_id: tenantId,
      ad_id: adId,
      tracking_id: trackingId,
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

    const { error: trackingSessionError, data: persistedSession } =
      await supabase
        .from("tracking_sessions")
        .insert(sessionData)
        .select("id, created_at")
        .maybeSingle();

    if (trackingSessionError) {
      console.error("tracking_session_not_persisted", {
        tenant_id: tenantId,
        ad_id: adId,
        tracking_id: trackingId,
        error: trackingSessionError.message,
      });

      return NextResponse.json(
        { error: "Falha ao registrar sessão de tracking." },
        { status: 500 }
      );
    }

    if (!persistedSession) {
      console.warn("tracking_session_blocked", {
        tenant_id: tenantId,
        ad_id: adId,
        tracking_id: trackingId,
      });

      return NextResponse.json(
        { error: "Sessão bloqueada por política de segurança." },
        { status: 403 }
      );
    }

    console.info("tracking_session_persisted", {
      tracking_id: trackingId,
      session_id: persistedSession.id,
    });

    const clickEventResult = await registerClickEvent({
      supabase,
      tenant_id: tenantId,
      tracking_id: trackingId,
      tracking_link_id: trackingLinkId,
      ad_id: adId,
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
          { error: "Número de WhatsApp inválido." },
          { status: 400 }
        );
      }

      const whatsappUrl = buildWhatsappUrl(phoneNumber, prefillMessage);
      return NextResponse.redirect(whatsappUrl.toString(), 302);
    }

    if (!destinationUrl) {
      return NextResponse.json(
        { error: "URL de destino não configurada." },
        { status: 400 }
      );
    }

    let redirectUrl: URL;

    try {
      redirectUrl = new URL(destinationUrl);
    } catch {
      return NextResponse.json(
        { error: "URL de destino inválida." },
        { status: 400 }
      );
    }

    addParamIfMissing(redirectUrl, "tracking_id", trackingId);
    addParamIfMissing(redirectUrl, "utm_source", sessionData.utm_source);
    addParamIfMissing(redirectUrl, "utm_campaign", sessionData.utm_campaign);
    addParamIfMissing(redirectUrl, "gclid", sessionData.gclid);
    addParamIfMissing(redirectUrl, "fbclid", sessionData.fbclid);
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