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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantContext(request);

  if (!auth.ok) {
    return auth.response;
  }

  const params = await context.params;
  const sourceId = normalizeSourceId(params?.id);
  if (!sourceId) {
    return NextResponse.json({ error: "Invalid source id." }, { status: 400 });
  }

  const { supabase, tenantId } = auth.context;

  const existing = await supabase
    .from("sales_sources")
    .select(
      "id, source_type, provider, name, status, health_status, secret_preview, last_event_at, last_success_at, last_error_at, last_error_code, created_at, updated_at"
    )
    .eq("tenant_id", tenantId)
    .eq("id", sourceId)
    .maybeSingle();

  if (existing.error) {
    return NextResponse.json({ error: "Failed to rotate sales source secret." }, { status: 500 });
  }

  if (!existing.data) {
    return NextResponse.json({ error: "Sales source not found." }, { status: 404 });
  }

  if (existing.data.status === "revoked") {
    return NextResponse.json({ error: "Revoked sales source cannot rotate secret." }, { status: 409 });
  }

  const pepper = process.env.SALES_SOURCE_SECRET_PEPPER;
  if (!pepper || !pepper.trim()) {
    return NextResponse.json(
      { error: "Missing SALES_SOURCE_SECRET_PEPPER.", code: "CONFIGURATION_ERROR" },
      { status: 500 }
    );
  }

  const { lookupKey, secret, token } = createSourceTokenParts();
  const secretHash = createHmac("sha256", pepper).update(secret).digest("hex");
  const secretPreview = createSecretPreview(secret);

  const updated = await supabase
    .from("sales_sources")
    .update({
      token_lookup_key: lookupKey,
      secret_hash: secretHash,
      secret_alg: "hmac_sha256",
      secret_preview: secretPreview,
      secret_rotated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .eq("id", sourceId)
    .select(
      "id, source_type, provider, name, status, health_status, secret_preview, last_event_at, last_success_at, last_error_at, last_error_code, created_at, updated_at"
    )
    .maybeSingle();

  if (updated.error || !updated.data) {
    return NextResponse.json({ error: "Failed to rotate sales source secret." }, { status: 500 });
  }

  return NextResponse.json(
    {
      item: toPublicSalesSource(updated.data as SalesSourceRow),
      secret: token,
    },
    { status: 200 }
  );
}
