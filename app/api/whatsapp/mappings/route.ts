import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

type WhatsappMappingRow = {
  id: string;
  sales_source_id: string;
  phone_number_id: string;
  business_account_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type SalesSourceRow = {
  id: string;
  tenant_id: string;
  provider: string;
  status: string;
};

type CreateMappingBody = {
  sales_source_id?: unknown;
  phone_number_id?: unknown;
  business_account_id?: unknown;
  tenant_id?: unknown;
  tenantId?: unknown;
  "x-tenant-id"?: unknown;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const ALLOWED_BODY_KEYS = new Set([
  "sales_source_id",
  "phone_number_id",
  "business_account_id",
]);
const FORBIDDEN_TENANT_BODY_KEYS = new Set(["tenant_id", "tenantId", "x-tenant-id"]);

function toPublicMapping(row: WhatsappMappingRow) {
  return {
    id: row.id,
    sales_source_id: row.sales_source_id,
    phone_number_id: row.phone_number_id,
    business_account_id: row.business_account_id,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function normalizeRequiredString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized ? normalized : null;
}

function normalizeOptionalString(value: unknown): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized ? normalized : null;
}

function isDuplicateActiveMappingError(error: { code?: string; message?: string } | null): boolean {
  return (
    error?.code === "23505" &&
    (error.message ?? "").includes("idx_whatsapp_phone_number_mappings_active_phone_number_id")
  );
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const { data, error } = await supabase
    .from("whatsapp_phone_number_mappings")
    .select("id, sales_source_id, phone_number_id, business_account_id, status, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Failed to list WhatsApp mappings." }, { status: 500 });
  }

  const items = (data ?? []).map((row) => toPublicMapping(row as WhatsappMappingRow));

  return NextResponse.json({ items }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  let body: CreateMappingBody;

  try {
    body = (await request.json()) as CreateMappingBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const bodyKeys = Object.keys(body);
  const hasTenantField = bodyKeys.some((key) => FORBIDDEN_TENANT_BODY_KEYS.has(key));
  if (hasTenantField) {
    return NextResponse.json({ error: "Tenant fields are not allowed." }, { status: 400 });
  }

  const hasUnknownField = bodyKeys.some((key) => !ALLOWED_BODY_KEYS.has(key));
  if (hasUnknownField) {
    return NextResponse.json({ error: "Invalid payload fields." }, { status: 400 });
  }

  const salesSourceId = normalizeRequiredString(body.sales_source_id);
  if (!salesSourceId || !UUID_PATTERN.test(salesSourceId)) {
    return NextResponse.json({ error: "Invalid sales_source_id." }, { status: 400 });
  }

  const phoneNumberId = normalizeRequiredString(body.phone_number_id);
  if (!phoneNumberId) {
    return NextResponse.json({ error: "Invalid phone_number_id." }, { status: 400 });
  }

  const businessAccountId = normalizeOptionalString(body.business_account_id);
  if (
    body.business_account_id !== undefined &&
    body.business_account_id !== null &&
    body.business_account_id !== "" &&
    !businessAccountId
  ) {
    return NextResponse.json({ error: "Invalid business_account_id." }, { status: 400 });
  }

  const { supabase, tenantId } = auth.context;

  const { data: salesSource, error: salesSourceError } = await supabase
    .from("sales_sources")
    .select("id, tenant_id, provider, status")
    .eq("id", salesSourceId)
    .maybeSingle<SalesSourceRow>();

  if (salesSourceError) {
    return NextResponse.json({ error: "Failed to validate sales source." }, { status: 500 });
  }

  if (
    !salesSource ||
    salesSource.tenant_id !== tenantId ||
    salesSource.provider !== "whatsapp_assistant" ||
    salesSource.status !== "active"
  ) {
    return NextResponse.json({ error: "Forbidden sales source." }, { status: 403 });
  }

  const { data: existingMapping, error: existingMappingError } = await supabase
    .from("whatsapp_phone_number_mappings")
    .select("id")
    .eq("phone_number_id", phoneNumberId)
    .eq("status", "active")
    .limit(1);

  if (existingMappingError) {
    return NextResponse.json({ error: "Failed to validate WhatsApp mapping." }, { status: 500 });
  }

  if ((existingMapping ?? []).length > 0) {
    return NextResponse.json(
      { error: "Active WhatsApp phone number mapping already exists." },
      { status: 409 }
    );
  }

  const { data, error } = await supabase
    .from("whatsapp_phone_number_mappings")
    .insert({
      tenant_id: tenantId,
      sales_source_id: salesSourceId,
      phone_number_id: phoneNumberId,
      business_account_id: businessAccountId,
      status: "active",
    })
    .select("id, sales_source_id, phone_number_id, business_account_id, status, created_at, updated_at")
    .single();

  if (isDuplicateActiveMappingError(error)) {
    return NextResponse.json(
      { error: "Active WhatsApp phone number mapping already exists." },
      { status: 409 }
    );
  }

  if (error || !data) {
    return NextResponse.json({ error: "Failed to create WhatsApp mapping." }, { status: 500 });
  }

  return NextResponse.json({ item: toPublicMapping(data as WhatsappMappingRow) }, { status: 201 });
}
