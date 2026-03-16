import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp-links";

export const runtime = "nodejs";

type TrackingLinkRow = {
  id: string;
  name: string | null;
  ref_code: string | null;
  channel: string | null;
  campaign: string | null;
  destination_type: string | null;
  destination_url: string | null;
  phone_number: string | null;
  prefill_message: string | null;
  active: boolean | null;
  created_at: string | null;
};

function normalizeText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function buildRefCode(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12);
}

function buildSlug(base: string): string {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 6);
  const root = slugify(base) || "link";
  return `${root}-${suffix}`;
}

function toResponseRow(row: TrackingLinkRow) {
  return {
    id: row.id,
    name: row.name ?? "Link rastreável",
    refCode: row.ref_code ?? "",
    channel: row.channel ?? "meta",
    campaign: row.campaign ?? null,
    destinationType: row.destination_type ?? "whatsapp",
    destinationUrl: row.destination_url ?? null,
    phoneNumber: row.phone_number ?? null,
    prefillMessage: row.prefill_message ?? null,
    active: Boolean(row.active ?? true),
    createdAt: row.created_at ?? null,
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
    .select(
      "id, name, ref_code, channel, campaign, destination_type, destination_url, phone_number, prefill_message, active, created_at"
    )
    .eq("tenant_id", tenantId)
    .or("active.is.null,active.eq.true")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    items: ((data ?? []) as TrackingLinkRow[]).map(toResponseRow),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;
  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  const channel = normalizeText(payload?.channel)?.toLowerCase() ?? "meta";
  const campaign = normalizeText(payload?.campaign);
  const name = normalizeText(payload?.name) ?? campaign ?? `Link ${channel === "meta" ? "Meta" : channel}`;
  const phoneNumber = normalizeWhatsAppPhone({
    phoneNumber: payload?.phoneNumber,
    countryIso: payload?.countryIso,
    nationalNumber: payload?.nationalNumber,
  });
  const prefillMessage = normalizeText(payload?.prefillMessage) ?? "Ref: {ref}";

  if (!phoneNumber) {
    return NextResponse.json({ error: "Informe um número de WhatsApp válido." }, { status: 400 });
  }

  const refCode = buildRefCode();
  const slug = buildSlug(campaign ?? name);

  const { data, error } = await supabase
    .from("tracking_links")
    .insert({
      tenant_id: tenantId,
      name,
      slug,
      ref_code: refCode,
      channel,
      campaign,
      destination_type: "whatsapp",
      phone_number: phoneNumber,
      prefill_message: prefillMessage,
      active: true,
    })
    .select(
      "id, name, ref_code, channel, campaign, destination_type, destination_url, phone_number, prefill_message, active, created_at"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: toResponseRow(data as TrackingLinkRow) }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;
  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const linkId = normalizeText(payload?.id);

  if (!linkId) {
    return NextResponse.json({ error: "Link inválido." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("tracking_links")
    .update({ active: false })
    .eq("tenant_id", tenantId)
    .eq("id", linkId)
    .select(
      "id, name, ref_code, channel, campaign, destination_type, destination_url, phone_number, prefill_message, active, created_at"
    )
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Link não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ item: toResponseRow(data as TrackingLinkRow) });
}

