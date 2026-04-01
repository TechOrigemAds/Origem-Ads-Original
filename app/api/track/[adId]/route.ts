import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { registerClickEvent } from "@/lib/registerClickEvent";

type TrackingLinkRow = { id: string; ref_code?: string | null; link_code?: string | null };

function toSafeSlugPart(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 12) || "ad";
}

async function resolveTrackingLinkId(params: {
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
  tenantId: string;
  adId: string;
  destinationUrl: string;
}): Promise<{
  trackingLinkId: string | null;
  trackingRefCode: string | null;
  error: string | null;
}> {
  const { supabase, tenantId, adId, destinationUrl } = params;

  const { data: existing, error: existingError } = await supabase
    .from("tracking_links")
    .select("id, ref_code, link_code")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!existingError) {
    const row = existing as TrackingLinkRow | null;
    if (row?.id) {
      return {
        trackingLinkId: row.id,
        trackingRefCode: row.ref_code ?? row.link_code ?? null,
        error: null,
      };
    }
  }

  const linkId = uuidv4();
  const refCode = linkId.replace(/-/g, "").slice(0, 12);
  const adSlug = toSafeSlugPart(adId);
  const nowIso = new Date().toISOString();

  const insertAttempts: Array<Record<string, unknown>> = [
    {
      id: linkId,
      tenant_id: tenantId,
      name: `Auto link ${adSlug}`,
      slug: `auto-${adSlug}-${Date.now().toString(36)}`,
      destination_type: "url",
      destination_url: destinationUrl,
      ad_id: adId,
      active: true,
      link_code: refCode,
      ref_code: refCode,
      channel: "meta",
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: linkId,
      tenant_id: tenantId,
      destination_url: destinationUrl,
      ad_id: adId,
      link_code: refCode,
      ref_code: refCode,
      channel: "meta",
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: linkId,
      tenant_id: tenantId,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  let lastErrorMessage = "Failed to create tracking link.";

  for (const payload of insertAttempts) {
    const { error } = await supabase.from("tracking_links").insert(payload);
    if (!error) {
      return { trackingLinkId: linkId, trackingRefCode: refCode, error: null };
    }

    lastErrorMessage = error.message;
  }

  return { trackingLinkId: null, trackingRefCode: null, error: lastErrorMessage };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ adId: string }> }
) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Configuracao de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const { adId } = await params;

  if (!adId) {
    return NextResponse.json({ error: "adId obrigatorio" }, { status: 400 });
  }

  const { data: ad, error: adError } = await supabase
    .from("ads")
    .select("id, tenant_id, destination_url")
    .eq("id", adId)
    .single();

  if (adError || !ad) {
    return NextResponse.json({ error: "Anuncio nao encontrado" }, { status: 404 });
  }

  const url = new URL(req.url);
  const trackingId = uuidv4();
  const forwardedFor = req.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? null;
  const userAgent = req.headers.get("user-agent");
  const referrer = req.headers.get("referer");

  const trackingLinkResult = await resolveTrackingLinkId({
    supabase,
    tenantId: ad.tenant_id,
    adId: ad.id,
    destinationUrl: ad.destination_url ?? "",
  });

  if (trackingLinkResult.error || !trackingLinkResult.trackingLinkId) {
    console.error("[track] tracking_link_resolve_failed", {
      tenant_id: ad.tenant_id,
      ad_id: ad.id,
      error: trackingLinkResult.error,
    });

    return NextResponse.json(
      { error: "Falha ao resolver tracking link para o clique." },
      { status: 500 }
    );
  }

  const sessionData = {
    id: uuidv4(),
    ad_id: ad.id,
    tenant_id: ad.tenant_id,
    tracking_id: trackingId,
    utm_source: url.searchParams.get("utm_source"),
    utm_campaign: url.searchParams.get("utm_campaign"),
    gclid: url.searchParams.get("gclid"),
    fbclid: url.searchParams.get("fbclid"),
    ip_address: ip,
    user_agent: userAgent,
    referrer,
  };

  const { error: trackingError } = await supabase
    .from("tracking_sessions")
    .insert(sessionData)
    .select("id, created_at")
    .maybeSingle();

  if (trackingError) {
    console.error("tracking_session_not_persisted", {
      tenant_id: ad.tenant_id,
      ad_id: ad.id,
      tracking_id: trackingId,
      error: trackingError.message,
    });

    return NextResponse.json(
      { error: "Falha ao registrar sessao de tracking." },
      { status: 500 }
    );
  }

  const { data: persistedSession } = await supabase
    .from("tracking_sessions")
    .select("id, created_at")
    .eq("tenant_id", ad.tenant_id)
    .eq("ad_id", ad.id)
    .eq("tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!persistedSession) {
    console.warn("tracking_session_blocked", {
      tenant_id: ad.tenant_id,
      ad_id: ad.id,
      tracking_id: trackingId,
      reason: "insert_returned_no_row_or_write_filtered",
    });

    return NextResponse.json(
      { error: "Sessao de tracking bloqueada por validacao de seguranca." },
      { status: 429 }
    );
  }

  console.info("tracking_session_persisted", {
    tenant_id: ad.tenant_id,
    ad_id: ad.id,
    tracking_id: trackingId,
    tracking_session_id: persistedSession.id,
    created_at: persistedSession.created_at,
  });

  const clickEventResult = await registerClickEvent({
    supabase,
    tenant_id: ad.tenant_id,
    tracking_link_id: trackingLinkResult.trackingLinkId,
    tracking_ref_code: trackingLinkResult.trackingRefCode,
    tracking_id: trackingId,
    ad_id: ad.id,
    user_agent: userAgent,
    ip,
  });

  if (clickEventResult.error) {
    console.error("click_event_not_persisted", {
      tenant_id: ad.tenant_id,
      ad_id: ad.id,
      tracking_link_id: trackingLinkResult.trackingLinkId,
      tracking_id: trackingId,
      error: clickEventResult.error.message,
    });

    return NextResponse.json({ error: "Falha ao registrar clique." }, { status: 500 });
  }

  console.info("[track] click_event_created", {
    tenant_id: ad.tenant_id,
    ad_id: ad.id,
    tracking_link_id: trackingLinkResult.trackingLinkId,
    tracking_id: trackingId,
  });

  if (!ad.destination_url) {
    return NextResponse.json(
      { error: "destination_url nao configurada para este anuncio." },
      { status: 400 }
    );
  }

  let destination: URL;

  try {
    destination = new URL(ad.destination_url);
  } catch {
    return NextResponse.json({ error: "destination_url invalida." }, { status: 400 });
  }

  destination.searchParams.set("tracking_id", trackingId);
  return NextResponse.redirect(destination.toString(), 302);
}
