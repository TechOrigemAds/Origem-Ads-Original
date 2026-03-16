import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { requireTenantContext } from "@/lib/api-auth";
import { resolvePhoneHashCandidate } from "@/lib/phone-hash";

type SalePayload = {
  tracking_id?: string;
  revenue?: number | string;
  ad_id?: string;
  unique_external_id?: string;
  phone?: string;
  phone_number?: string;
  phone_hash?: string;
  metadata?: Record<string, unknown> | null;
};

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  let payload: SalePayload;

  try {
    payload = (await request.json()) as SalePayload;
  } catch {
    return NextResponse.json({ error: "Body JSON inválido." }, { status: 400 });
  }

  const trackingId = payload.tracking_id?.trim();
  const adId = payload.ad_id?.trim();
  const uniqueExternalId = payload.unique_external_id?.trim() || null;
  const metadata = payload.metadata ? { ...payload.metadata } : {};
  const revenue = Number(payload.revenue);
  const phoneHash = resolvePhoneHashCandidate([
    payload.phone_hash,
    metadata?.phone_hash,
    payload.phone,
    payload.phone_number,
    metadata?.phone,
    metadata?.phone_number,
  ]);

  delete metadata.phone;
  delete metadata.phone_number;

  if (phoneHash) {
    metadata.phone_hash = phoneHash;
  }

  if (!trackingId || !adId || !Number.isFinite(revenue) || revenue <= 0) {
    return NextResponse.json(
      {
        error: "Campos obrigatórios inválidos: tracking_id, ad_id e revenue (> 0).",
      },
      { status: 400 }
    );
  }

  const { data: ad, error: adError } = await supabase
    .from("ads")
    .select("id")
    .eq("id", adId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (adError) {
    return NextResponse.json({ error: adError.message }, { status: 500 });
  }

  if (!ad) {
    return NextResponse.json({ error: "Anúncio não encontrado para o tenant." }, { status: 403 });
  }

  const { data: session, error: sessionError } = await supabase
    .from("tracking_sessions")
    .select("ad_id, expires_at")
    .eq("tracking_id", trackingId)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 500 });
  }

  const sessionExpired =
    !!session?.expires_at && new Date(session.expires_at).getTime() <= Date.now();

  if (!session || sessionExpired || session.ad_id !== adId) {
    return NextResponse.json(
      { error: "tracking_id inválido para este anúncio." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();

  const { error } = await supabase.from("sales").insert({
    id: uuidv4(),
    tracking_id: trackingId,
    tenant_id: tenantId,
    ad_id: adId,
    value: revenue,
    refund_amount: 0,
    status: "confirmed",
    confirmed_at: nowIso,
    revenue,
    unique_external_id: uniqueExternalId,
    metadata: Object.keys(metadata).length > 0 ? metadata : null,
    created_at: nowIso,
  });

  if (error) {
    if (error.code === "23505" && uniqueExternalId) {
      return NextResponse.json({ success: true, duplicate: true }, { status: 200 });
    }

    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
