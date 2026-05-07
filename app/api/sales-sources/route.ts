import { createHmac, randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/api-auth";

export const runtime = "nodejs";

type SalesSourceRow = {
  id: string;
  source_type: string;
  provider: string;
  name: string;
  status: string;
  health_status: string;
  secret_preview: string | null;
  last_event_at: string | null;
  last_success_at: string | null;
  last_error_at: string | null;
  last_error_code: string | null;
  created_at: string;
  updated_at: string;
};

type CreateSourceBody = {
  source_type?: unknown;
  provider?: unknown;
  name?: unknown;
};

type UpdateSourceBody = {
  id?: unknown;
  status?: unknown;
};

const ALLOWED_SOURCE_TYPES = new Set(["crm", "gateway", "management_system", "custom"]);
const ALLOWED_PATCH_STATUSES = new Set(["inactive", "revoked"]);
const PROVIDER_PATTERN = /^[a-z0-9_-]+$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PROVIDER_LENGTH = 64;
const MAX_NAME_LENGTH = 120;

function toPublicSalesSource(row: SalesSourceRow) {
  return {
    id: row.id,
    source_type: row.source_type,
    provider: row.provider,
    name: row.name,
    status: row.status,
    health_status: row.health_status,
    secret_preview: row.secret_preview,
    last_event_at: row.last_event_at,
    last_success_at: row.last_success_at,
    last_error_at: row.last_error_at,
    last_error_code: row.last_error_code,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function normalizeProvider(value: unknown): string | null {
  if (value === undefined || value === null || value === "") {
    return "custom";
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (!normalized || normalized.length > MAX_PROVIDER_LENGTH) {
    return null;
  }

  if (!PROVIDER_PATTERN.test(normalized)) {
    return null;
  }

  return normalized;
}

function normalizeName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  if (!normalized || normalized.length > MAX_NAME_LENGTH) {
    return null;
  }

  return normalized;
}

function normalizeSourceId(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  if (!UUID_PATTERN.test(normalized)) {
    return null;
  }

  return normalized;
}

function normalizePatchStatus(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (!ALLOWED_PATCH_STATUSES.has(normalized)) {
    return null;
  }

  return normalized;
}

function createSecretPreview(secret: string): string {
  const start = secret.slice(0, 4);
  const end = secret.slice(-4);
  return `${start}...${end}`;
}

function createSourceTokenParts() {
  const lookupKey = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const token = `oa_src_${lookupKey}_${secret}`;
  return { lookupKey, secret, token };
}

export async function GET(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, tenantId } = auth.context;

  const { data, error } = await supabase
    .from("sales_sources")
    .select(
      "id, source_type, provider, name, status, health_status, secret_preview, last_event_at, last_success_at, last_error_at, last_error_code, created_at, updated_at"
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Failed to list sales sources." }, { status: 500 });
  }

  const items = (data ?? []).map((row) => toPublicSalesSource(row as SalesSourceRow));

  return NextResponse.json({ items }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  let body: CreateSourceBody;

  try {
    body = (await request.json()) as CreateSourceBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const allowedKeys = new Set(["source_type", "provider", "name"]);
  const bodyKeys = Object.keys(body ?? {});
  const hasUnknownField = bodyKeys.some((key) => !allowedKeys.has(key));

  if (hasUnknownField) {
    return NextResponse.json({ error: "Invalid payload fields." }, { status: 400 });
  }

  const sourceType = typeof body.source_type === "string" ? body.source_type.trim().toLowerCase() : "";
  if (!ALLOWED_SOURCE_TYPES.has(sourceType)) {
    return NextResponse.json({ error: "Invalid source_type." }, { status: 400 });
  }

  const provider = normalizeProvider(body.provider);
  if (!provider) {
    return NextResponse.json({ error: "Invalid provider." }, { status: 400 });
  }

  const name = normalizeName(body.name);
  if (!name) {
    return NextResponse.json({ error: "Invalid name." }, { status: 400 });
  }

  const pepper = process.env.SALES_SOURCE_SECRET_PEPPER;
  if (!pepper || !pepper.trim()) {
    return NextResponse.json(
      { error: "Missing SALES_SOURCE_SECRET_PEPPER.", code: "CONFIGURATION_ERROR" },
      { status: 500 }
    );
  }

  const { supabase, tenantId } = auth.context;
  const { lookupKey, secret, token } = createSourceTokenParts();
  const secretHash = createHmac("sha256", pepper).update(secret).digest("hex");
  const secretPreview = createSecretPreview(secret);

  const { data, error } = await supabase
    .from("sales_sources")
    .insert({
      tenant_id: tenantId,
      source_type: sourceType,
      provider,
      name,
      status: "active",
      health_status: "pending",
      auth_type: "bearer_token",
      token_lookup_key: lookupKey,
      secret_hash: secretHash,
      secret_alg: "hmac_sha256",
      secret_preview: secretPreview,
    })
    .select(
      "id, source_type, provider, name, status, health_status, secret_preview, last_event_at, last_success_at, last_error_at, last_error_code, created_at, updated_at"
    )
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Failed to create sales source." }, { status: 500 });
  }

  return NextResponse.json(
    {
      item: toPublicSalesSource(data as SalesSourceRow),
      secret: token,
    },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  let body: UpdateSourceBody;

  try {
    body = (await request.json()) as UpdateSourceBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const allowedKeys = new Set(["id", "status"]);
  const bodyKeys = Object.keys(body ?? {});
  const hasUnknownField = bodyKeys.some((key) => !allowedKeys.has(key));

  if (hasUnknownField) {
    return NextResponse.json({ error: "Invalid payload fields." }, { status: 400 });
  }

  const sourceId = normalizeSourceId(body.id);
  if (!sourceId) {
    return NextResponse.json({ error: "Invalid source id." }, { status: 400 });
  }

  const status = normalizePatchStatus(body.status);
  if (!status) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const { supabase, tenantId } = auth.context;

  const { data, error } = await supabase
    .from("sales_sources")
    .update({ status })
    .eq("tenant_id", tenantId)
    .eq("id", sourceId)
    .select(
      "id, source_type, provider, name, status, health_status, secret_preview, last_event_at, last_success_at, last_error_at, last_error_code, created_at, updated_at"
    )
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Failed to update sales source." }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Sales source not found." }, { status: 404 });
  }

  return NextResponse.json({ item: toPublicSalesSource(data as SalesSourceRow) }, { status: 200 });
}