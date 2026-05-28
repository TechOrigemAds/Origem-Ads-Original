import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifySalesSourceToken } from "@/lib/sales-sources/verifySalesSourceToken";

export const runtime = "nodejs";

function getVerifyToken(): string | null {
  const token = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  return token ? token : null;
}

export async function GET(request: NextRequest) {
  const configuredVerifyToken = getVerifyToken();

  if (!configuredVerifyToken) {
    return NextResponse.json(
      { error: "whatsapp_verify_token_not_configured" },
      { status: 503 }
    );
  }

  const mode = request.nextUrl.searchParams.get("hub.mode")?.trim() ?? "";
  const verifyToken =
    request.nextUrl.searchParams.get("hub.verify_token")?.trim() ?? "";
  const challenge = request.nextUrl.searchParams.get("hub.challenge") ?? "";

  if (mode !== "subscribe") {
    return NextResponse.json({ error: "invalid_webhook_mode" }, { status: 400 });
  }

  if (!challenge) {
    return NextResponse.json({ error: "missing_challenge" }, { status: 400 });
  }

  if (verifyToken !== configuredVerifyToken) {
    return NextResponse.json({ error: "invalid_verify_token" }, { status: 403 });
  }

  return new NextResponse(challenge, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
    },
  });
}

const DRY_RUN_HEADER = "x-origem-whatsapp-dry-run";
const MAX_BODY_BYTES = 64 * 1024;
const SIGNATURE_HEADER = "x-hub-signature-256";
const SOURCE_TOKEN_HEADER = "x-origem-whatsapp-source-token";

function hasTenantKey(input: unknown): boolean {
  const forbidden = new Set(["tenant_id", "tenantid", "x-tenant-id"]);

  if (Array.isArray(input)) {
    return input.some((item) => hasTenantKey(item));
  }

  if (!input || typeof input !== "object") {
    return false;
  }

  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    const normalized = key.trim().toLowerCase();
    if (forbidden.has(normalized)) {
      return true;
    }
    if (hasTenantKey(value)) {
      return true;
    }
  }

  return false;
}

function isValidStructure(payload: unknown): payload is {
  object: string;
  entry: Array<{
    changes: Array<{
      value: {
        messaging_product: string;
        messages?: unknown[];
        statuses?: unknown[];
      };
    }>;
  }>;
} {
  if (!payload || typeof payload !== "object") {
    return false;
  }

  const body = payload as Record<string, unknown>;
  if (body.object !== "whatsapp_business_account") {
    return false;
  }

  if (!Array.isArray(body.entry) || body.entry.length === 0) {
    return false;
  }

  for (const entry of body.entry) {
    if (!entry || typeof entry !== "object") {
      return false;
    }

    const changes = (entry as Record<string, unknown>).changes;
    if (!Array.isArray(changes) || changes.length === 0) {
      return false;
    }

    for (const change of changes) {
      if (!change || typeof change !== "object") {
        return false;
      }

      const value = (change as Record<string, unknown>).value;
      if (!value || typeof value !== "object") {
        return false;
      }

      if ((value as Record<string, unknown>).messaging_product !== "whatsapp") {
        return false;
      }
    }
  }

  return true;
}

function countNestedItems(
  payload: {
    entry: Array<{ changes: Array<{ value: { messages?: unknown[]; statuses?: unknown[] } }> }>;
  },
  key: "messages" | "statuses"
): number {
  let total = 0;
  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      const candidate = change.value[key];
      if (Array.isArray(candidate)) {
        total += candidate.length;
      }
    }
  }
  return total;
}

function isValidSignature(params: {
  signatureHeader: string;
  rawBody: string;
  secret: string;
}): boolean {
  const { signatureHeader, rawBody, secret } = params;
  if (!signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const provided = signatureHeader.trim();
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;
  const providedBuffer = Buffer.from(provided, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

export async function POST(request?: NextRequest) {
  if (process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_POST_ENABLED !== "1") {
    return NextResponse.json(
      { error: "whatsapp_inbound_not_implemented" },
      { status: 405 }
    );
  }

  if (!request) {
    return NextResponse.json(
      { error: "whatsapp_dry_run_header_required" },
      { status: 403 }
    );
  }

  if (request.headers.get(DRY_RUN_HEADER)?.trim() !== "1") {
    return NextResponse.json(
      { error: "whatsapp_dry_run_header_required" },
      { status: 403 }
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json({ error: "unsupported_content_type" }, { status: 415 });
  }

  const appSecret = process.env.ORIGEM_ASSISTANT_WHATSAPP_DRY_RUN_APP_SECRET?.trim() ?? "";
  if (!appSecret) {
    return NextResponse.json(
      { error: "whatsapp_dry_run_app_secret_not_configured" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  }

  const signatureHeader = request.headers.get(SIGNATURE_HEADER)?.trim() ?? "";
  if (!signatureHeader) {
    return NextResponse.json({ error: "missing_signature" }, { status: 401 });
  }

  if (!isValidSignature({ signatureHeader, rawBody, secret: appSecret })) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  const sourceToken = request.headers.get(SOURCE_TOKEN_HEADER)?.trim() ?? "";
  if (!sourceToken) {
    return NextResponse.json({ error: "whatsapp_source_token_required" }, { status: 401 });
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim() || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "whatsapp_source_token_server_not_configured" },
      { status: 503 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
  const verifiedSource = await verifySalesSourceToken({ supabase, token: sourceToken });
  if (!verifiedSource.ok) {
    return NextResponse.json({ error: "whatsapp_source_token_invalid" }, { status: 401 });
  }

  if (verifiedSource.source.provider !== "whatsapp_assistant") {
    return NextResponse.json(
      { error: "whatsapp_source_provider_not_allowed" },
      { status: 403 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (hasTenantKey(payload)) {
    return NextResponse.json({ error: "tenant_key_not_allowed" }, { status: 400 });
  }

  if (!isValidStructure(payload)) {
    return NextResponse.json({ error: "invalid_payload_structure" }, { status: 400 });
  }

  return NextResponse.json(
    {
      status: "dry_run",
      provider: "whatsapp",
      mode: "structural_only",
      accepted: true,
      entryCount: payload.entry.length,
      messageCount: countNestedItems(payload, "messages"),
      statusCount: countNestedItems(payload, "statuses"),
      signatureValidated: true,
      sourceTokenValidated: true,
      tenantResolved: true,
      sourceProvider: verifiedSource.source.provider,
      warning: "no_writes_no_receipt_no_core",
    },
    { status: 200 }
  );
}
