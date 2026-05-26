import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { checkApiRateLimit, extractClientIp } from "@/lib/rate-limit";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

type PixelEventBody = {
  event_type: string;
  tracking_id?: string;
  ad_id?: string;
  revenue?: number;
  metadata?: Record<string, JsonValue>;
};

const PIXEL_SCOPE = "api:pixel";
const PIXEL_RATE_LIMIT = 300;
const PIXEL_RATE_WINDOW_SECONDS = 60;

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Configuração de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const rateLimit = await checkApiRateLimit({
    supabase,
    scope: PIXEL_SCOPE,
    identifier: extractClientIp(req),
    limit: PIXEL_RATE_LIMIT,
    windowSeconds: PIXEL_RATE_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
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
    revenue,
    metadata,
  } = body;

  if (!event_type) {
    return NextResponse.json(
      { error: "event_type é obrigatório." },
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

  if (!tracking_id) {
    return NextResponse.json(
      { error: "tracking_id é obrigatório para pixel." },
      { status: 400 }
    );
  }

  const { data: sessionRow, error: sessionError } = await supabase
    .from("tracking_sessions")
    .select("tenant_id, ad_id")
    .eq("tracking_id", tracking_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json(
      { error: "Falha ao resolver tracking_id.", details: sessionError.message },
      { status: 500 }
    );
  }

  if (!sessionRow?.tenant_id) {
    return NextResponse.json(
      { error: "tracking_id não encontrado para pixel." },
      { status: 404 }
    );
  }

  const resolvedTenantId = sessionRow.tenant_id;
  const resolvedAdId = ad_id ?? sessionRow.ad_id;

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

