import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireTenantContext } from "@/lib/api-auth";
import { buildPublicTrackingUrl } from "@/lib/tracking/redirect";

type DestinationType = "whatsapp" | "url";

type RuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

type TrackingLinkListRow = {
  id: string;
  slug: string;
  name: string;
  destination_type: DestinationType;
  destination_url: string | null;
  phone_number: string | null;
  utm_campaign: string | null;
  active: boolean;
  created_at: string;
};

type TenantSlugRow = {
  slug?: string | null;
};

type TrackingLinkCreateRow = {
  id: string;
  slug: string;
  destination_type: DestinationType;
  active: boolean;
};

type CreateTrackingLinkPayload = {
  tenant_id?: unknown;
  name?: unknown;
  destination_type?: unknown;
  phone_number?: unknown;
  destination_url?: unknown;
  prefill_message?: unknown;
  utm_source?: unknown;
  utm_medium?: unknown;
  utm_campaign?: unknown;
  utm_content?: unknown;
  utm_term?: unknown;
  ad_account_id?: unknown;
  campaign_id?: unknown;
  adset_id?: unknown;
  ad_id?: unknown;
};

const SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const MAX_SLUG_ATTEMPTS = 3;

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

function parseOptionalTextField(
  payload: Record<string, unknown>,
  fieldName: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = payload[fieldName];

  if (value === undefined || value === null) {
    return { ok: true, value: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: `${fieldName} deve ser texto.` };
  }

  const normalized = value.trim();
  return { ok: true, value: normalized.length > 0 ? normalized : null };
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

function slugifyName(name: string): string {
  const ascii = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const slug = ascii.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug.length > 0 ? slug : "tracking-link";
}

function randomSlugSuffix(length: number): string {
  const bytes = randomBytes(length);
  let suffix = "";

  for (let index = 0; index < length; index += 1) {
    suffix += SLUG_ALPHABET[bytes[index] % SLUG_ALPHABET.length];
  }

  return suffix;
}

function isSlugCollisionError(error: RuntimeError | null): boolean {
  if (!error) {
    return false;
  }

  if (error.code === "23505") {
    return true;
  }

  const errorText = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();
  return errorText.includes("slug") && errorText.includes("unique");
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
      event: "tracking_links_tenant_slug_resolution_failed",
      tenant_id: params.tenantId,
      error: runtimeError.message,
      timestamp: new Date().toISOString(),
    });
  }

  return params.tenantId;
}

export async function GET(request: NextRequest) {
  const tenantOverrideError = rejectClientTenantOverride(request);

  if (tenantOverrideError) {
    return tenantOverrideError;
  }

  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const { data, error } = await supabase
    .from("tracking_links")
    .select("id, slug, name, destination_type, destination_url, phone_number, utm_campaign, active, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as TrackingLinkListRow[];
  const tenantPathSegment = await resolveTenantPathSegment({ supabase, tenantId });

  return NextResponse.json({
    tenant_path_segment: tenantPathSegment,
    links: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      destination_type: row.destination_type,
      destination_url: row.destination_url,
      phone_number: row.phone_number,
      utm_campaign: row.utm_campaign,
      active: row.active,
      created_at: row.created_at,
      public_tracking_url: buildPublicTrackingUrl({
        tenantSlug: tenantPathSegment,
        slug: row.slug,
        fallbackOrigin: request.nextUrl.origin,
      }),
    })),
  });
}

export async function POST(request: NextRequest) {
  const tenantOverrideError = rejectClientTenantOverride(request);

  if (tenantOverrideError) {
    return tenantOverrideError;
  }

  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  let payload: CreateTrackingLinkPayload;

  try {
    payload = (await request.json()) as CreateTrackingLinkPayload;
  } catch {
    return NextResponse.json({ error: "Body JSON invalido." }, { status: 400 });
  }

  if (!isPlainObject(payload)) {
    return NextResponse.json({ error: "Body deve ser um objeto JSON." }, { status: 400 });
  }

  if (Object.prototype.hasOwnProperty.call(payload, "tenant_id")) {
    return NextResponse.json(
      { error: "tenant_id nao pode ser enviado pelo client." },
      { status: 400 }
    );
  }

  const name = textOrNull(payload.name);

  if (!name) {
    return NextResponse.json({ error: "name e obrigatorio." }, { status: 400 });
  }

  const destinationType = textOrNull(payload.destination_type);

  if (destinationType !== "whatsapp" && destinationType !== "url") {
    return NextResponse.json(
      { error: "destination_type e obrigatorio e deve ser 'whatsapp' ou 'url'." },
      { status: 400 }
    );
  }

  const phoneField = parseOptionalTextField(payload, "phone_number");

  if (!phoneField.ok) {
    return NextResponse.json({ error: phoneField.error }, { status: 400 });
  }

  const destinationUrlField = parseOptionalTextField(payload, "destination_url");

  if (!destinationUrlField.ok) {
    return NextResponse.json({ error: destinationUrlField.error }, { status: 400 });
  }

  let normalizedPhoneNumber: string | null = null;

  if (destinationType === "whatsapp") {
    if (!phoneField.value) {
      return NextResponse.json(
        { error: "phone_number e obrigatorio quando destination_type = 'whatsapp'." },
        { status: 400 }
      );
    }

    try {
      normalizedPhoneNumber = normalizePhoneToE164(phoneField.value);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "phone_number invalido." },
        { status: 400 }
      );
    }
  }

  let normalizedDestinationUrl: string | null = null;

  if (destinationType === "url") {
    if (!destinationUrlField.value) {
      return NextResponse.json(
        { error: "destination_url e obrigatorio quando destination_type = 'url'." },
        { status: 400 }
      );
    }

    try {
      normalizedDestinationUrl = normalizeDestinationUrl(destinationUrlField.value);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "destination_url invalido." },
        { status: 400 }
      );
    }
  }

  const optionalFieldNames = [
    "prefill_message",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "ad_account_id",
    "campaign_id",
    "adset_id",
    "ad_id",
  ] as const;

  const optionalValues: Record<string, string | null> = {};

  for (const fieldName of optionalFieldNames) {
    const optionalField = parseOptionalTextField(payload, fieldName);

    if (!optionalField.ok) {
      return NextResponse.json({ error: optionalField.error }, { status: 400 });
    }

    optionalValues[fieldName] = optionalField.value;
  }

  const slugPrefix = slugifyName(name);
  const tenantPathSegment = await resolveTenantPathSegment({ supabase, tenantId });

  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
    const candidateSlug = `${slugPrefix}-${randomSlugSuffix(4)}`;

    const { data: existingSlug, error: existingSlugError } = await supabase
      .from("tracking_links")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("slug", candidateSlug)
      .limit(1)
      .maybeSingle();

    if (existingSlugError) {
      return NextResponse.json({ error: existingSlugError.message }, { status: 500 });
    }

    if (existingSlug) {
      continue;
    }

    const { data: createdLink, error: createError } = await supabase
      .from("tracking_links")
      .insert({
        tenant_id: tenantId,
        name,
        slug: candidateSlug,
        destination_type: destinationType,
        destination_url: normalizedDestinationUrl,
        phone_number: normalizedPhoneNumber,
        prefill_message: optionalValues.prefill_message,
        utm_source: optionalValues.utm_source,
        utm_medium: optionalValues.utm_medium,
        utm_campaign: optionalValues.utm_campaign,
        utm_content: optionalValues.utm_content,
        utm_term: optionalValues.utm_term,
        ad_account_id: optionalValues.ad_account_id,
        campaign_id: optionalValues.campaign_id,
        adset_id: optionalValues.adset_id,
        ad_id: optionalValues.ad_id,
        active: true,
        metadata: {},
        updated_at: new Date().toISOString(),
      })
      .select("id, slug, destination_type, active")
      .limit(1)
      .maybeSingle();

    if (createError) {
      if (isSlugCollisionError(createError as RuntimeError)) {
        continue;
      }

      return NextResponse.json({ error: createError.message }, { status: 500 });
    }

    const link = (createdLink as TrackingLinkCreateRow | null) ?? null;

    if (!link) {
      return NextResponse.json(
        { error: "Falha ao criar tracking link." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        id: link.id,
        slug: link.slug,
        public_tracking_url: buildPublicTrackingUrl({
          tenantSlug: tenantPathSegment,
          slug: link.slug,
          fallbackOrigin: request.nextUrl.origin,
        }),
        destination_type: link.destination_type,
        active: link.active,
      },
      { status: 201 }
    );
  }

  return NextResponse.json(
    { error: "Nao foi possivel gerar um slug unico apos 3 tentativas." },
    { status: 409 }
  );
}
