import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  buildWhatsappReceiptCandidate,
  type WhatsappReceiptCandidateErrorCode,
} from "@/lib/origem-assistant/buildWhatsappReceiptCandidate";
import {
  resolveWhatsappTenant,
  type ResolveWhatsappTenantErrorCode,
} from "@/lib/origem-assistant/resolveWhatsappTenant";
import { persistWhatsappInboundEvent } from "@/lib/origem-assistant/persistWhatsappInboundEvent";
import { evaluateWhatsappReceiptWriteGate } from "@/lib/origem-assistant/whatsappReceiptWriteGate";
import { parseMerchantReply } from "@/lib/origem-assistant/parseMerchantReply";
import { buildWhatsappReceiptPayload } from "@/lib/origem-assistant/buildWhatsappReceiptPayload";
import { buildWhatsappSaleCandidateDryRunInput } from "@/lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput";
import { buildWhatsappSaleCandidateDryRun } from "@/lib/origem-assistant/buildWhatsappSaleCandidateDryRun";
import {
  writeReceiptCore,
  type WriteReceiptCoreSupabaseClient,
} from "@/lib/receipt/writeReceiptCore";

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

const MAX_BODY_BYTES = 512 * 1024;
const SIGNATURE_HEADER = "x-hub-signature-256";

type WhatsappPayload = {
  object: string;
  entry: Array<{
    id?: unknown;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata?: {
          phone_number_id?: unknown;
        };
        messages?: Array<{
          id?: unknown;
          type?: unknown;
          text?: {
            body?: unknown;
          };
        }>;
        statuses?: unknown[];
      };
    }>;
  }>;
};

type QueryResult<T> = {
  data: T | null;
  error: { message?: string; code?: string } | null;
};

type SupabaseReadQuery = {
  eq(column: string, value: string): SupabaseReadQuery;
  limit(count: number): SupabaseReadQuery;
  maybeSingle<T>(): PromiseLike<QueryResult<T>>;
  then<TResult1 = QueryResult<unknown[]>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<unknown[]>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2>;
};

type SupabaseInsertQuery = {
  select(columns: string): SupabaseInsertQuery;
  single<T>(): PromiseLike<QueryResult<T>>;
};

type WhatsappSupabaseClient = {
  from(table: string): {
    select(columns: string): SupabaseReadQuery;
    insert(payload: Record<string, unknown>): SupabaseInsertQuery;
  };
};

function createMappingResolverClient(supabase: WhatsappSupabaseClient) {
  return {
    from(table: string) {
      const filters: Array<{ column: string; value: string }> = [];
      let selectedColumns = "*";
      let rowLimit: number | null = null;

      const applyFilters = () => {
        let query = supabase.from(table).select(selectedColumns);
        for (const filter of filters) {
          query = query.eq(filter.column, filter.value);
        }
        return rowLimit === null ? query : query.limit(rowLimit);
      };

      return {
        select(columns: string) {
          selectedColumns = columns;
          return this;
        },
        eq(column: string, value: string) {
          filters.push({ column, value });
          return this;
        },
        limit(count: number) {
          rowLimit = count;
          return this;
        },
        maybeSingle<T>() {
          return applyFilters().maybeSingle<T>() as PromiseLike<QueryResult<T>>;
        },
        then<TResult1 = QueryResult<unknown[]>, TResult2 = never>(
          onfulfilled?: ((value: QueryResult<unknown[]>) => TResult1 | PromiseLike<TResult1>) | null,
          onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
        ) {
          return applyFilters().then(onfulfilled, onrejected);
        },
      };
    },
  };
}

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

function isValidStructure(payload: unknown): payload is WhatsappPayload {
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
  payload: WhatsappPayload,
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

function getAppSecret(): string | null {
  const secret = process.env.WHATSAPP_APP_SECRET?.trim();
  return secret ? secret : null;
}

function getPhoneNumberId(payload: WhatsappPayload): string | null {
  const phoneNumberId = payload.entry[0]?.changes[0]?.value.metadata?.phone_number_id;
  return typeof phoneNumberId === "string" && phoneNumberId.trim() === phoneNumberId && phoneNumberId
    ? phoneNumberId
    : null;
}

function getBusinessAccountId(payload: WhatsappPayload): string | null {
  const businessAccountId = payload.entry[0]?.id;
  return typeof businessAccountId === "string" && businessAccountId.trim() === businessAccountId && businessAccountId
    ? businessAccountId
    : null;
}

function getFirstMessageId(payload: WhatsappPayload): string | null {
  const messageId = payload.entry[0]?.changes[0]?.value.messages?.[0]?.id;
  return typeof messageId === "string" && messageId.trim() === messageId && messageId
    ? messageId
    : null;
}

function getFirstMessageText(payload: WhatsappPayload): string | null {
  const body = payload.entry[0]?.changes[0]?.value.messages?.[0]?.text?.body;
  return typeof body === "string" && body.trim() === body && body ? body : null;
}

function getInboundMessages(payload: WhatsappPayload) {
  const messages: Array<{
    providerMessageId: string;
    messageType: string;
    messageText?: string;
  }> = [];

  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      const changeMessages = change.value.messages;
      if (!Array.isArray(changeMessages)) {
        continue;
      }

      for (const message of changeMessages) {
        const providerMessageId = typeof message.id === "string" ? message.id.trim() : "";
        const messageType = typeof message.type === "string" ? message.type.trim() : "";
        if (!providerMessageId || !messageType) {
          continue;
        }

        const textBody = typeof message.text?.body === "string" ? message.text.body : undefined;
        messages.push({
          providerMessageId,
          messageType,
          ...(messageType === "text" && textBody ? { messageText: textBody } : {}),
        });
      }
    }
  }

  return messages;
}

function getMappingErrorStatus(code: ResolveWhatsappTenantErrorCode): number {
  switch (code) {
    case "whatsapp_mapping_phone_number_missing":
      return 400;
    case "whatsapp_mapping_source_not_found":
      return 404;
    case "whatsapp_mapping_multiple_sources":
      return 409;
    case "whatsapp_mapping_business_account_mismatch":
    case "whatsapp_mapping_source_inactive":
    case "whatsapp_mapping_source_provider_mismatch":
    case "whatsapp_mapping_tenant_source_mismatch":
      return 403;
    case "whatsapp_mapping_storage_not_available":
    case "whatsapp_mapping_server_error":
      return 503;
  }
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
  if (!request) {
    return NextResponse.json(
      { error: "whatsapp_inbound_not_implemented" },
      { status: 405 }
    );
  }

  const appSecret = getAppSecret();
  if (!appSecret) {
    return NextResponse.json(
      { error: "whatsapp_app_secret_not_configured" },
      { status: 503 }
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json({ error: "unsupported_content_type" }, { status: 415 });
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

  const phoneNumberId = getPhoneNumberId(payload);
  if (!phoneNumberId) {
    return NextResponse.json({ error: "whatsapp_mapping_phone_number_missing" }, { status: 400 });
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim() || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "whatsapp_mapping_server_not_configured" },
      { status: 503 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
    global: { fetch: globalThis.fetch },
  }) as unknown as WhatsappSupabaseClient;
  const tenantResult = await resolveWhatsappTenant({
    supabase: createMappingResolverClient(supabase),
    phoneNumberId,
    businessAccountId: getBusinessAccountId(payload),
  });

  if (!tenantResult.ok) {
    return NextResponse.json(
      { error: tenantResult.code },
      { status: getMappingErrorStatus(tenantResult.code) }
    );
  }

  const businessAccountId = getBusinessAccountId(payload);
  const inboundMessages = getInboundMessages(payload);
  const firstInboundMessage = inboundMessages[0];
  let shadowSingleMessageDuplicate: true | undefined;
  for (const message of inboundMessages) {
    const persistResult = await persistWhatsappInboundEvent({
      supabase,
      tenantId: tenantResult.tenantId,
      mappingId: tenantResult.mappingId,
      salesSourceId: tenantResult.salesSourceId,
      phoneNumberId,
      businessAccountId,
      providerMessageId: message.providerMessageId,
      messageType: message.messageType,
      messageText: message.messageText,
    });

    if (inboundMessages.length === 1 && persistResult.status === "duplicate") {
      shadowSingleMessageDuplicate = true;
    }

    if (!persistResult.ok && persistResult.reason !== "whatsapp_inbound_write_disabled") {
      console.warn("[whatsapp] inbound_event_persist_not_applied", {
        status: persistResult.status,
        reason: persistResult.reason,
      });
    }
  }

  const receiptCandidateResult = buildWhatsappReceiptCandidate({
    tenantId: tenantResult.tenantId,
    mappingId: tenantResult.mappingId,
    salesSourceId: tenantResult.salesSourceId,
    phoneNumberId,
    businessAccountId,
    messageId: getFirstMessageId(payload),
    messageText: getFirstMessageText(payload),
  });

  const receiptCandidateCode: WhatsappReceiptCandidateErrorCode | undefined =
    receiptCandidateResult.ok ? undefined : receiptCandidateResult.code;
  const msgText = getFirstMessageText(payload);
  const parsed = msgText ? parseMerchantReply(msgText) : null;
  const shadowInboundMessage = firstInboundMessage;
  const shadowMessageText = shadowInboundMessage?.messageText;
  const parsedBelongsToShadowMessage =
    msgText !== null &&
    shadowMessageText !== undefined &&
    msgText === shadowMessageText;
  const shadowDryRunInput = buildWhatsappSaleCandidateDryRunInput({
    tenantContext: {
      tenantId: tenantResult.tenantId,
      mappingId: tenantResult.mappingId,
      salesSourceId: tenantResult.salesSourceId,
      phoneNumberId,
      businessAccountId,
    },
    inboundMessage: {
      providerMessageId: shadowInboundMessage?.providerMessageId,
      messageType: shadowInboundMessage?.messageType,
      messageText: shadowMessageText,
    },
    ...(parsed && parsedBelongsToShadowMessage
      ? {
          parsedSignal: {
            parserStatus: parsed.status,
            parserAction: parsed.action,
            parserReason: parsed.reason,
            shortRef: parsed.shortRef,
            amount: parsed.amount,
            currency: parsed.currency,
          },
        }
      : {}),
    ...(shadowSingleMessageDuplicate === true
      ? { persistResult: { isDuplicate: true } }
      : {}),
  });
  const shadowDryRunResult = buildWhatsappSaleCandidateDryRun(shadowDryRunInput);
  void shadowDryRunResult;
  const receiptWriteGate = evaluateWhatsappReceiptWriteGate();

  let saleConfirmed = false;
  let receiptWriteAttempted = false;
  let receiptWriteOk = false;
  let receiptWriteDuplicate = false;
  let receiptWriteCode: string | undefined;

  if (receiptWriteGate.enabled) {
    if (
      parsed &&
      parsed.status === "parsed" &&
      parsed.action === "sale" &&
      typeof parsed.amount === "number" &&
      parsed.amount > 0 &&
      parsed.shortRef
    ) {
      const msgId = getFirstMessageId(payload);
      if (msgId) {
        const adapterResult = buildWhatsappReceiptPayload({
          tenantId: tenantResult.tenantId,
          phoneNumberId,
          businessAccountId,
          messageId: msgId,
          shortRef: parsed.shortRef,
          amount: parsed.amount,
          currency: "BRL",
          messageText: parsed.rawText,
          mode: "production",
        });

        if (adapterResult.ok) {
          receiptWriteAttempted = true;
          try {
            const coreResult = await writeReceiptCore({
              supabase: supabase as unknown as WriteReceiptCoreSupabaseClient,
              tenantId: tenantResult.tenantId,
              trackingRef: adapterResult.receiptPayload.tracking_id,
              revenue: adapterResult.receiptPayload.revenue,
              currency: adapterResult.receiptPayload.currency,
              externalOrderId: adapterResult.receiptPayload.external_order_id,
              productName: null,
              notes: adapterResult.receiptPayload.notes ?? null,
            });

            receiptWriteOk = coreResult.ok;
            if (coreResult.ok) {
              receiptWriteDuplicate = coreResult.duplicate;
              saleConfirmed = !coreResult.duplicate;
            } else {
              receiptWriteCode = coreResult.code;
              console.warn("[whatsapp] receipt_core_write_failed", {
                code: coreResult.code,
                tenant_id_masked: `${tenantResult.tenantId.slice(0, 8)}...`,
              });
            }
          } catch (err) {
            receiptWriteCode = "receipt_core_unexpected_error";
            console.warn("[whatsapp] receipt_core_unexpected_error", {
              error: err instanceof Error ? err.message : "unknown",
              tenant_id_masked: `${tenantResult.tenantId.slice(0, 8)}...`,
            });
          }
        }
      }
    }
  }

  return NextResponse.json(
    {
      ok: true,
      provider: "whatsapp",
      tenantResolved: true,
      tenantIdMasked: `${tenantResult.tenantId.slice(0, 8)}...`,
      phoneNumberIdMasked: `${phoneNumberId.slice(0, 4)}****`,
      receiptCandidate: receiptCandidateResult.ok,
      ...(receiptCandidateCode ? { receiptCandidateCode } : {}),
      receiptWriteGateCode: receiptWriteGate.code,
      saleConfirmed,
      ...(receiptWriteAttempted ? {
        receiptWriteAttempted,
        receiptWriteOk,
        receiptWriteDuplicate,
        ...(receiptWriteCode ? { receiptWriteCode } : {}),
      } : {}),
      entryCount: payload.entry.length,
      messageCount: countNestedItems(payload, "messages"),
      statusCount: countNestedItems(payload, "statuses"),
      ...(saleConfirmed || receiptWriteAttempted ? {} : { warning: "no_writes_no_receipt_no_core" }),
    },
    { status: 200 }
  );
}
