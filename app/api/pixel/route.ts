import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

type PixelEventBody = {
  event_type: string;
  tracking_id?: string;
  ad_id?: string;
  tenant_id?: string;
  revenue?: number;
  metadata?: Record<string, any>;
};

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  let body: PixelEventBody;

  try {
    body = (await req.json()) as PixelEventBody;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const {
    event_type,
    tracking_id,
    ad_id,
    tenant_id,
    revenue,
    metadata,
  } = body;

  if (!tenant_id || !event_type) {
    return NextResponse.json(
      { error: "tenant_id e event_type são obrigatórios." },
      { status: 400 }
    );
  }

  // Normalizar event_type para minúsculo mas manter contrato do banco (valores definidos no CHECK)
  const normalizedEventType = event_type.toLowerCase();

  const allowedTypes = new Set([
    "click",
    "view",
    "lead",
    "sale",
    "page_view",
    "checkout_view",
    "add_to_cart",
  ]);

  if (!allowedTypes.has(normalizedEventType)) {
    return NextResponse.json(
      { error: "event_type inválido para pixel." },
      { status: 400 }
    );
  }

  // Resolver ad por tracking_id se não for explicitado (tenant já vem do pixel)
  let resolvedTenantId = tenant_id ?? null;
  let resolvedAdId = ad_id ?? null;

  if (tracking_id && (!resolvedTenantId || !resolvedAdId)) {
    const { data: sessionRow } = await supabase
      .from("tracking_sessions")
      .select("tenant_id, ad_id")
      .eq("tracking_id", tracking_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionRow) {
      resolvedTenantId = resolvedTenantId ?? sessionRow.tenant_id;
      resolvedAdId = resolvedAdId ?? sessionRow.ad_id;
    }
  }

  const { error: insertError } = await supabase.from("tracking_events").insert({
    tenant_id: resolvedTenantId,
    ad_id: resolvedAdId,
    tracking_id,
    event_type: normalizedEventType,
    revenue: revenue ?? null,
    metadata: metadata ?? null,
    raw_payload: body,
  });

  if (insertError) {
    return NextResponse.json(
      { error: "Falha ao registrar evento de pixel.", details: insertError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

