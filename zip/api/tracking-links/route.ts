import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

type TrackingLinkRow = Record<string, unknown>;

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);
}

function sanitizeNullable(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizePhone(value: unknown): string | null {
  const raw = sanitizeNullable(value);

  if (!raw) {
    return null;
  }

  const digits = raw.replace(/\D/g, "");
  return digits || null;
}

function buildPublicTrackingUrl(origin: string, slug: string): string {
  return `${origin}/r/${slug}`;
}

function toResponseItem(origin: string, row: TrackingLinkRow) {
  const slug = typeof row.slug === "string" ? row.slug : null;

  return {
    ...row,
    public_tracking_url: slug ? buildPublicTrackingUrl(origin, slug) : null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const { data, error } = await supabase
    .from("tracking_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Falha ao listar tracking links." },
      { status: 500 }
    );
  }

  const items = (data ?? []).map((row) =>
    toResponseItem(request.nextUrl.origin, row as TrackingLinkRow)
  );

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  if (!body) {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const name = sanitizeNullable(body.name);
  const destinationType = body.destination_type === "url" ? "url" : "whatsapp";
  const phoneNumber = normalizePhone(body.phone_number);
  const destinationUrl = sanitizeNullable(body.destination_url);

  if (!name) {
    return NextResponse.json({ error: "Nome do link é obrigatório." }, { status: 400 });
  }

  if (destinationType === "whatsapp" && !phoneNumber) {
    return NextResponse.json(
      { error: "Número de WhatsApp é obrigatório para destino WhatsApp." },
      { status: 400 }
    );
  }

  if (destinationType === "url" && !destinationUrl) {
    return NextResponse.json(
      { error: "URL de destino é obrigatória para destino URL." },
      { status: 400 }
    );
  }

  const baseSlug = slugify(name);
  const slug = `${baseSlug || "origem"}-${Math.random().toString(36).slice(2, 7)}`;

  const payload = {
    tenant_id: auth.context.tenantId,
    name,
    slug,
    active: body.active === false ? false : true,
    destination_type: destinationType,
    phone_number: destinationType === "whatsapp" ? phoneNumber : null,
    destination_url: destinationType === "url" ? destinationUrl : null,
    prefill_message: sanitizeNullable(body.prefill_message),
    utm_source: sanitizeNullable(body.utm_source),
    utm_medium: sanitizeNullable(body.utm_medium),
    utm_campaign: sanitizeNullable(body.utm_campaign),
    utm_content: sanitizeNullable(body.utm_content),
    utm_term: sanitizeNullable(body.utm_term),
    ad_account_id: sanitizeNullable(body.ad_account_id),
    campaign_id: sanitizeNullable(body.campaign_id),
    adset_id: sanitizeNullable(body.adset_id),
    ad_id: sanitizeNullable(body.ad_id),
  };

  const { data, error } = await auth.context.supabase
    .from("tracking_links")
    .insert(payload)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Falha ao criar tracking link." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    item: toResponseItem(request.nextUrl.origin, data as TrackingLinkRow),
  });
}