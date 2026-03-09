import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";
import { buildPublicTrackingUrl } from "@/lib/tracking/redirect";

type DestinationType = "whatsapp" | "url";

type RouteParams = Promise<{ id: string }>;

type RuntimeError = {
  code?: string;
  message?: string;
};

type TenantSlugRow = {
  slug?: string | null;
};

type TrackingLinkRow = {
  id: string;
  slug: string;
  name?: string;
  destination_type: DestinationType;
  phone_number: string | null;
  destination_url: string | null;
  prefill_message?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  ad_account_id?: string | null;
  campaign_id?: string | null;
  adset_id?: string | null;
  ad_id?: string | null;
  active: boolean;
  created_at?: string;
  updated_at?: string;
};

type TrackingLinkUpdateRow = {
  id: string;
  slug: string;
  destination_type: DestinationType;
  active: boolean;
  updated_at: string;
};

type PatchPayload = {
  tenant_id?: unknown;
  slug?: unknown;
  destination_type?: unknown;
  name?: unknown;
  destination_url?: unknown;
  phone_number?: unknown;
  prefill_message?: unknown;
  utm_source?: unknown;
  utm_medium?: unknown;
  utm_campaign?: unknown;
  utm_content?: unknown;
  utm_term?: unknown;
  active?: unknown;
};

const PATCH_ALLOWED_FIELDS = new Set([
  "name",
  "destination_url",
  "phone_number",
  "prefill_message",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "active",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textOrNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function normalizePhoneToE164(phoneNumber: string): string {
  const compact = phoneNumber.trim().replace(/[\s\-()]/g, "");
  const hasLeadingPlus = compact.startsWith("+");
  const digits = compact.replace(/\D/g, "");

  if (digits.length < 8) {
    throw new Error("phone_number invalido. Use formato E.164, por exemplo +5511999999999.");
  }

  let normalizedDigits = digits;

  if (!hasLeadingPlus) {
    normalizedDigits = digits.startsWith("55") ? digits : `55${digits}`;
  }

  return `+${normalizedDigits}`;
}

function normalizeDestinationUrl(rawUrl: string): string {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error("destination_url invalido. Informe URL completa iniciando com http(s)://.");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("destination_url invalido. Apenas http:// ou https:// sao permitidos.");
  }

  return parsedUrl.toString();
}

function rejectClientTenantOverride(request: NextRequest): NextResponse | null {
  const hasHeaderTenant = textOrNull(request.headers.get("x-tenant-id"));
  const hasQueryTenant = textOrNull(request.nextUrl.searchParams.get("tenant_id"));

  if (!hasHeaderTenant && !hasQueryTenant) {
    return null;
  }

  return NextResponse.json(
    { error: "tenant_id deve ser resolvido pela sessao autenticada." },
    { status: 400 }
  );
}

async function resolveTenantPathSegment(params: {
  supabase: SupabaseClient;
  tenantId: string;
}): Promise<string> {
  const { data, error } = await params.supabase
    .from("tenants")
    .select("slug")
    .eq("id", params.tenantId)
    .limit(1)
    .maybeSingle();

  if (!error) {
    const tenantSlug = textOrNull((data as TenantSlugRow | null)?.slug ?? null);
    return tenantSlug ?? params.tenantId;
  }

  const runtimeError = error as RuntimeError;

  if (runtimeError.code !== "42703" && runtimeError.code !== "42P01") {
    console.error({
      event: "tracking_link_detail_tenant_slug_resolution_failed",
      tenant_id: params.tenantId,
      error: runtimeError.message,
      timestamp: new Date().toISOString(),
    });
  }

  return params.tenantId;
}

function parsePatchTextField(
  payload: Record<string, unknown>,
  fieldName: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = payload[fieldName];

  if (value === null) {
    return { ok: true, value: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: `${fieldName} deve ser texto.` };
  }

  const normalized = value.trim();
  return { ok: true, value: normalized.length > 0 ? normalized : null };
}

async function findTrackingLink(params: {
  supabase: SupabaseClient;
  tenantId: string;
  trackingLinkId: string;
}): Promise<{ row: TrackingLinkRow | null; error: string | null }> {
  const { data, error } = await params.supabase
    .from("tracking_links")
    .select("id, slug, destination_type, phone_number, destination_url, active")
    .eq("tenant_id", params.tenantId)
    .eq("id", params.trackingLinkId)
    .limit(1)
    .maybeSingle();

  if (error) {
    return { row: null, error: error.message };
  }

  return { row: (data as TrackingLinkRow | null) ?? null, error: null };
}

export async function GET(
  request: NextRequest,
  { params }: { params: RouteParams }
) {
  const tenantOverrideError = rejectClientTenantOverride(request);

  if (tenantOverrideError) {
    return tenantOverrideError;
  }

  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { id: trackingLinkId } = await params;
  const { supabase, tenantId } = auth.context;

  if (!trackingLinkId?.trim()) {
    return NextResponse.json({ error: "id e obrigatorio." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("tracking_links")
    .select(
      "id, slug, name, destination_type, destination_url, phone_number, prefill_message, utm_source, utm_medium, utm_campaign, utm_content, utm_term, ad_account_id, campaign_id, adset_id, ad_id, active, created_at, updated_at"
    )
    .eq("tenant_id", tenantId)
    .eq("id", trackingLinkId)
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Tracking link nao encontrado." }, { status: 404 });
  }

  const tenantPathSegment = await resolveTenantPathSegment({ supabase, tenantId });
  const row = data as TrackingLinkRow;

  return NextResponse.json({
    id: row.id,
    slug: row.slug,
    name: row.name ?? "",
    destination_type: row.destination_type,
    destination_url: row.destination_url,
    phone_number: row.phone_number,
    prefill_message: row.prefill_message ?? null,
    utm_source: row.utm_source ?? null,
    utm_medium: row.utm_medium ?? null,
    utm_campaign: row.utm_campaign ?? null,
    utm_content: row.utm_content ?? null,
    utm_term: row.utm_term ?? null,
    ad_account_id: row.ad_account_id ?? null,
    campaign_id: row.campaign_id ?? null,
    adset_id: row.adset_id ?? null,
    ad_id: row.ad_id ?? null,
    active: row.active,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    tenant_path_segment: tenantPathSegment,
    public_tracking_url: buildPublicTrackingUrl({
      tenantSlug: tenantPathSegment,
      slug: row.slug,
      fallbackOrigin: request.nextUrl.origin,
    }),
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: RouteParams }
) {
  const tenantOverrideError = rejectClientTenantOverride(request);

  if (tenantOverrideError) {
    return tenantOverrideError;
  }

  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { id: trackingLinkId } = await params;
  const { supabase, tenantId } = auth.context;

  if (!trackingLinkId?.trim()) {
    return NextResponse.json({ error: "id e obrigatorio." }, { status: 400 });
  }

  let payload: PatchPayload;

  try {
    payload = (await request.json()) as PatchPayload;
  } catch {
    return NextResponse.json({ error: "Body JSON invalido." }, { status: 400 });
  }

  if (!isPlainObject(payload)) {
    return NextResponse.json({ error: "Body deve ser um objeto JSON." }, { status: 400 });
  }

  const payloadKeys = Object.keys(payload);

  if (payloadKeys.length === 0) {
    return NextResponse.json({ error: "Nenhum campo para atualizar." }, { status: 400 });
  }

  if (Object.prototype.hasOwnProperty.call(payload, "tenant_id")) {
    return NextResponse.json(
      { error: "tenant_id nao pode ser enviado pelo client." },
      { status: 400 }
    );
  }

  if (Object.prototype.hasOwnProperty.call(payload, "slug")) {
    return NextResponse.json(
      { error: "slug nao pode ser alterado apos a criacao." },
      { status: 400 }
    );
  }

  if (Object.prototype.hasOwnProperty.call(payload, "destination_type")) {
    return NextResponse.json(
      { error: "destination_type nao pode ser alterado apos a criacao." },
      { status: 400 }
    );
  }

  const invalidFields = payloadKeys.filter((field) => !PATCH_ALLOWED_FIELDS.has(field));

  if (invalidFields.length > 0) {
    return NextResponse.json(
      { error: `Campos nao permitidos: ${invalidFields.join(", ")}.` },
      { status: 400 }
    );
  }

  const foundLink = await findTrackingLink({ supabase, tenantId, trackingLinkId });

  if (foundLink.error) {
    return NextResponse.json({ error: foundLink.error }, { status: 500 });
  }

  if (!foundLink.row) {
    return NextResponse.json({ error: "Tracking link nao encontrado." }, { status: 404 });
  }

  const link = foundLink.row;

  const updates: Record<string, unknown> = {};

  if (Object.prototype.hasOwnProperty.call(payload, "name")) {
    const name = textOrNull(payload.name);

    if (!name) {
      return NextResponse.json({ error: "name e obrigatorio." }, { status: 400 });
    }

    updates.name = name;
  }

  const patchTextFields = [
    "destination_url",
    "phone_number",
    "prefill_message",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
  ] as const;

  for (const fieldName of patchTextFields) {
    if (!Object.prototype.hasOwnProperty.call(payload, fieldName)) {
      continue;
    }

    const parsed = parsePatchTextField(payload, fieldName);

    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    updates[fieldName] = parsed.value;
  }

  if (Object.prototype.hasOwnProperty.call(payload, "active")) {
    if (typeof payload.active !== "boolean") {
      return NextResponse.json({ error: "active deve ser booleano." }, { status: 400 });
    }

    updates.active = payload.active;
  }

  let resolvedPhoneNumber =
    Object.prototype.hasOwnProperty.call(updates, "phone_number")
      ? (updates.phone_number as string | null)
      : link.phone_number;

  let resolvedDestinationUrl =
    Object.prototype.hasOwnProperty.call(updates, "destination_url")
      ? (updates.destination_url as string | null)
      : link.destination_url;

  if (link.destination_type === "whatsapp") {
    if (!resolvedPhoneNumber) {
      return NextResponse.json(
        { error: "phone_number e obrigatorio para links com destination_type = 'whatsapp'." },
        { status: 400 }
      );
    }

    try {
      resolvedPhoneNumber = normalizePhoneToE164(resolvedPhoneNumber);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "phone_number invalido." },
        { status: 400 }
      );
    }

    updates.phone_number = resolvedPhoneNumber;
  }

  if (link.destination_type === "url") {
    if (!resolvedDestinationUrl) {
      return NextResponse.json(
        { error: "destination_url e obrigatorio para links com destination_type = 'url'." },
        { status: 400 }
      );
    }

    try {
      resolvedDestinationUrl = normalizeDestinationUrl(resolvedDestinationUrl);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "destination_url invalido." },
        { status: 400 }
      );
    }

    updates.destination_url = resolvedDestinationUrl;
  }

  if (
    Object.prototype.hasOwnProperty.call(updates, "destination_url") &&
    updates.destination_url !== null &&
    typeof updates.destination_url === "string"
  ) {
    try {
      updates.destination_url = normalizeDestinationUrl(updates.destination_url);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "destination_url invalido." },
        { status: 400 }
      );
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nenhum campo para atualizar." }, { status: 400 });
  }

  updates.updated_at = new Date().toISOString();

  const { data: updatedLink, error: updateError } = await supabase
    .from("tracking_links")
    .update(updates)
    .eq("tenant_id", tenantId)
    .eq("id", trackingLinkId)
    .select("id, slug, destination_type, active, updated_at")
    .limit(1)
    .maybeSingle();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  if (!updatedLink) {
    return NextResponse.json({ error: "Tracking link nao encontrado." }, { status: 404 });
  }

  const normalized = updatedLink as TrackingLinkUpdateRow;

  return NextResponse.json({
    id: normalized.id,
    slug: normalized.slug,
    destination_type: normalized.destination_type,
    active: normalized.active,
    updated_at: normalized.updated_at,
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: RouteParams }
) {
  const tenantOverrideError = rejectClientTenantOverride(request);

  if (tenantOverrideError) {
    return tenantOverrideError;
  }

  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { id: trackingLinkId } = await params;
  const { supabase, tenantId } = auth.context;

  if (!trackingLinkId?.trim()) {
    return NextResponse.json({ error: "id e obrigatorio." }, { status: 400 });
  }

  const { data: archivedLink, error: archiveError } = await supabase
    .from("tracking_links")
    .update({
      active: false,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .eq("id", trackingLinkId)
    .select("id, slug, destination_type, active, updated_at")
    .limit(1)
    .maybeSingle();

  if (archiveError) {
    return NextResponse.json({ error: archiveError.message }, { status: 500 });
  }

  if (!archivedLink) {
    return NextResponse.json({ error: "Tracking link nao encontrado." }, { status: 404 });
  }

  const normalized = archivedLink as TrackingLinkUpdateRow;

  return NextResponse.json({
    id: normalized.id,
    slug: normalized.slug,
    destination_type: normalized.destination_type,
    active: normalized.active,
    updated_at: normalized.updated_at,
    archived: true,
  });
}
