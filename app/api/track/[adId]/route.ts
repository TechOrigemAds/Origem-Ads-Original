import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { registerClickEvent } from "@/lib/registerClickEvent";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ adId: string }> }
) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const { adId } = await params;

  if (!adId) {
    return NextResponse.json({ error: "adId obrigatório" }, { status: 400 });
  }

  // Buscar anúncio
  const { data: ad, error: adError } = await supabase
    .from("ads")
    .select("id, tenant_id, destination_url")
    .eq("id", adId)
    .single();

  if (adError || !ad) {
    return NextResponse.json({ error: "Anúncio não encontrado" }, { status: 404 });
  }

  const url = new URL(req.url);

  const trackingId = uuidv4();

  const forwardedFor = req.headers.get("x-forwarded-for");
  const ip =
    forwardedFor?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null;

  const userAgent = req.headers.get("user-agent");
  const referrer = req.headers.get("referer");

  // Capturar UTMs e parâmetros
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


  // Salvar sessão (função/trigger no banco cuida de antifraude e expires_at)
  const { error: trackingError } = await supabase
    .from("tracking_sessions")
    .insert(sessionData);

  // Registrar também em click_events
  await registerClickEvent({
    supabase,
    tenant_id: ad.tenant_id,
    tracking_id: trackingId,
    campaign_id: null, // Adapte se disponível
    ad_id: ad.id,
    user_agent: userAgent,
    ip,
  });

  if (trackingError) {
    return NextResponse.json(
      { error: "Falha ao registrar sessão de tracking." },
      { status: 500 }
    );
  }

  // Validar destination_url antes de redirecionar
  if (!ad.destination_url) {
    return NextResponse.json(
      { error: "destination_url não configurada para este anúncio." },
      { status: 400 }
    );
  }

  let destination: URL;

  try {
    destination = new URL(ad.destination_url);
  } catch {
    return NextResponse.json(
      { error: "destination_url inválida." },
      { status: 400 }
    );
  }

  destination.searchParams.set("tracking_id", trackingId);

  return NextResponse.redirect(destination.toString(), 302);
}

