import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const runtime = "nodejs";

type TrackingLinkDestinationRow = {
  tenant_id: string;
  ref_code: string;
  destination_type: string | null;
  destination_url: string | null;
  phone_number: string | null;
  prefill_message: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  ad_id: string | null;
  active: boolean | null;
};

function normalizePhoneNumber(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const normalized = value.replace(/[^\d]/g, "");
  return normalized.length >= 10 ? normalized : null;
}

function applyUtmParams(url: URL, row: TrackingLinkDestinationRow) {
  const entries = [
    ["utm_source", row.utm_source],
    ["utm_medium", row.utm_medium],
    ["utm_campaign", row.utm_campaign],
    ["utm_content", row.utm_content],
    ["utm_term", row.utm_term],
  ] as const;

  for (const [key, value] of entries) {
    if (value && !url.searchParams.has(key)) {
      url.searchParams.set(key, value);
    }
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ refCode: string }> }
) {
  const admin = getSupabaseAdminClient();

  if (!admin) {
    return NextResponse.json(
      { error: "Configuração de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const { refCode } = await params;

  if (!refCode) {
    return NextResponse.json({ error: "ref_code obrigatório." }, { status: 400 });
  }

  const { data, error } = await admin
    .from("tracking_links")
    .select(
      "tenant_id, ref_code, destination_type, destination_url, phone_number, prefill_message, utm_source, utm_medium, utm_campaign, utm_content, utm_term, ad_id, active"
    )
    .eq("ref_code", refCode)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const row = data as TrackingLinkDestinationRow | null;

  if (!row || row.active === false) {
    return NextResponse.json({ error: "Link rastreável não encontrado." }, { status: 404 });
  }

  await admin.from("click_events").insert({
    tenant_id: row.tenant_id,
    ref_code: row.ref_code,
    ad_id: row.ad_id,
  });

  if ((row.destination_type ?? "whatsapp") === "url") {
    if (!row.destination_url) {
      return NextResponse.json({ error: "destination_url ausente." }, { status: 400 });
    }

    try {
      const destination = new URL(row.destination_url);
      applyUtmParams(destination, row);
      return NextResponse.redirect(destination.toString(), 302);
    } catch {
      return NextResponse.json({ error: "destination_url inválida." }, { status: 400 });
    }
  }

  const phoneNumber = normalizePhoneNumber(row.phone_number);

  if (!phoneNumber) {
    return NextResponse.json({ error: "phone_number ausente." }, { status: 400 });
  }

  const destination = new URL(`https://wa.me/${phoneNumber}`);
  const template = row.prefill_message ?? "Ref: {ref}";
  destination.searchParams.set("text", template.replaceAll("{ref}", row.ref_code));

  return NextResponse.redirect(destination.toString(), 302);
}
