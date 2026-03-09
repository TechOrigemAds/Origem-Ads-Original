import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { checkApiRateLimit, extractClientIp } from "@/lib/rate-limit";

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

type WebhookBody = {
  tenant_id?: unknown;
  phone?: unknown;
  text?: unknown;
  provider?: unknown;
  provider_message_id?: unknown;
  is_from_seller?: unknown;
  ctwa_clid?: unknown;
  message_timestamp?: unknown;
  occurred_at?: unknown;
};

type TenantRow = {
  id: string;
};

type ClickEventRow = {
  click_id: string | null;
  ref_code: string | null;
  ctwa_clid: string | null;
  metadata?: Record<string, JsonValue> | null;
};

type IdentityMatchRow = {
  id: string;
  click_id: string | null;
  confidence: number | null;
  ref_code: string | null;
  composite_confidence?: number | null;
};

type IdentityEdgeType = "phone_hash" | "click_id" | "ctwa_clid" | "crm_id";

type IdentityEdgeRow = {
  edge_type: IdentityEdgeType;
};

type ConversationRow = {
  id: string;
  event_type: string | null;
  event_value: number | null;
  metadata?: Record<string, JsonValue> | null;
  meta_capi_status?: string | null;
  meta_capi_event_id?: string | null;
  retry_count?: number | null;
  next_retry_at?: string | null;
};

type RuntimeError = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

type AdAccountRow = {
  id: string;
  pixel_id: string | null;
  access_token: string | null;
  test_event_code: string | null;
  status: string | null;
  metadata: Record<string, JsonValue> | null;
};

type TenantCapabilityRow = {
  meta_capi_enabled: boolean | null;
};

type MetaCapiStatus = "pending" | "sent" | "failed" | "retrying" | "no_config";

type OperationalEventType =
  | "quote_sent"
  | "quote_approved"
  | "purchase_confirmed"
  | "follow_up"
  | "lost";

type OperationalEventMatch = {
  eventType: OperationalEventType;
  eventValue: number | null;
  patternMatched: string;
};

type OperationalEventResponse = {
  event_type: OperationalEventType;
  event_value: number | null;
  inference_confidence: number;
  meta_capi_status?: MetaCapiStatus | null;
  meta_capi_event_id?: string | null;
  retry_count?: number;
  next_retry_at?: string | null;
};

const WHATSAPP_SCOPE = "api:whatsapp:message-received";
const WHATSAPP_RATE_LIMIT = 120;
const WHATSAPP_RATE_WINDOW_SECONDS = 60;
const MAX_MESSAGE_AGE_DAYS = 30;
const OPERATIONAL_INFERENCE_CONFIDENCE = 0.8;
const META_CAPI_GRAPH_VERSION = "v20.0";
const META_CAPI_BACKOFF_MINUTES = [1, 5, 15] as const;
const META_CAPI_MAX_RETRIES = META_CAPI_BACKOFF_MINUTES.length;
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;
const COMPOSITE_CONFIDENCE_WEIGHTS: Record<IdentityEdgeType, number> = {
  phone_hash: 0.45,
  click_id: 0.3,
  ctwa_clid: 0.25,
  crm_id: 0.15,
};

const REF_CODE_REGEX = /\[ref:\s*([A-Z0-9]{4,10})\]/i;
const VALUE_REGEX = /r\$?\s*([\d.,]+)(?:\s*(mil|k))?/i;
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const OPERATIONAL_PATTERNS: Array<{
  eventType: OperationalEventType;
  patternMatched: string;
  regex: RegExp;
}> = [
  {
    eventType: "purchase_confirmed",
    patternMatched: "purchase_confirmed",
    regex:
      /(fechou|vend[ea]|comprou|pagou?|conclu(?:i|\u00ed)do|confirmad[oa]).*?(r\$?\s*[\d.,]+\s*(?:mil|k)?)|(total|valor).*?(r\$?\s*[\d.,]+\s*(?:mil|k)?)|pix.*?(r\$?\s*[\d.,]+\s*(?:mil|k)?)/i,
  },
  {
    eventType: "quote_sent",
    patternMatched: "quote_sent",
    regex:
      /(or(?:c|\u00e7)ament|propost|cota(?:c|\u00e7)(?:a|\u00e3)o).*?(r\$?\s*[\d.,]+\s*(?:mil|k)?)|valores?\s*(?:totais?\s*)?(r\$?\s*[\d.,]+\s*(?:mil|k)?)|totaliza?\s*(r\$?\s*[\d.,]+\s*(?:mil|k)?)/i,
  },
  {
    eventType: "quote_approved",
    patternMatched: "quote_approved",
    regex: /(aprovou?|aceitou?|ok|perfeito|otimo|procede).*?(or(?:c|\u00e7)ament|propost)/i,
  },
  {
    eventType: "follow_up",
    patternMatched: "follow_up",
    regex:
      /(agendar|marcar|dia|hor(?:a|\u00e1)rio|pr(?:o|\u00f3)ximo|volta).*?(para|dia|quando)/i,
  },
  {
    eventType: "lost",
    patternMatched: "lost",
    regex: /(cancelou?|n(?:a|\u00e3)o\s+(?:vai|quero)|desisti|imposs(?:i|\u00ed)vel|caro demais)/i,
  },
];

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function normalizeProvider(value: unknown): string {
  const normalized = asNonEmptyString(value);
  return normalized ? normalized.toLowerCase() : "manual";
}

function asBoolean(value: unknown): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value === 1;
  }

  if (typeof value !== "string") {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

function parseMessageTimestamp(value: unknown): Date | null {
  if (typeof value === "number") {
    const asMilliseconds = value > 10_000_000_000 ? value : value * 1000;
    const fromNumber = new Date(asMilliseconds);
    return Number.isNaN(fromNumber.getTime()) ? null : fromNumber;
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  if (normalized.length === 0) {
    return null;
  }

  const asNumber = Number.parseInt(normalized, 10);
  if (!Number.isNaN(asNumber) && /^\d+$/.test(normalized)) {
    const asMilliseconds = normalized.length > 10 ? asNumber : asNumber * 1000;
    const fromUnix = new Date(asMilliseconds);
    return Number.isNaN(fromUnix.getTime()) ? null : fromUnix;
  }

  const parsedDate = new Date(normalized);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function isOlderThanDays(date: Date, days: number): boolean {
  const ageMs = Date.now() - date.getTime();
  return ageMs > days * 24 * 60 * 60 * 1000;
}

function isValidUuid(value: string): boolean {
  return UUID_V4_REGEX.test(value);
}

function normalizePhoneToE164(input: string): string {
  const trimmed = input.trim();

  // Remove spaces, dashes and parentheses while preserving an optional leading plus.
  const keepPlusAndDigits = trimmed.replace(/[\s\-()]/g, "");
  const hasPlus = keepPlusAndDigits.startsWith("+");

  const digits = keepPlusAndDigits.replace(/\D/g, "");

  if (digits.length === 0) {
    throw new Error("phone_invalid");
  }

  let normalizedDigits = digits;

  if (!hasPlus) {
    normalizedDigits = digits.startsWith("55") ? digits : `55${digits}`;
  }

  return `+${normalizedDigits}`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeEventValue(text: string): number | null {
  const match = text.match(VALUE_REGEX);

  if (!match || !match[1]) {
    return null;
  }

  const suffix = match[2]?.toLowerCase() ?? null;
  let numericPart = match[1].replace(/\s/g, "");

  const commaCount = (numericPart.match(/,/g) ?? []).length;
  const dotCount = (numericPart.match(/\./g) ?? []).length;

  if (commaCount > 0 && dotCount > 0) {
    const lastComma = numericPart.lastIndexOf(",");
    const lastDot = numericPart.lastIndexOf(".");

    if (lastComma > lastDot) {
      numericPart = numericPart.replace(/\./g, "").replace(",", ".");
    } else {
      numericPart = numericPart.replace(/,/g, "");
    }
  } else if (commaCount > 0) {
    const parts = numericPart.split(",");

    if (parts.length === 2 && parts[1]?.length === 2) {
      numericPart = `${parts[0]}.${parts[1]}`;
    } else {
      numericPart = parts.join("");
    }
  } else if (dotCount > 0) {
    const parts = numericPart.split(".");

    if (parts.length === 2 && parts[1]?.length === 3) {
      numericPart = parts.join("");
    } else if (parts.length > 2 && parts[parts.length - 1]?.length === 2) {
      const decimalPart = parts[parts.length - 1];
      const integerPart = parts.slice(0, -1).join("");
      numericPart = `${integerPart}.${decimalPart}`;
    } else if (parts.length > 2) {
      numericPart = parts.join("");
    }
  }

  const parsed = Number.parseFloat(numericPart);

  if (!Number.isFinite(parsed)) {
    return null;
  }

  const multiplier = suffix === "k" || suffix === "mil" ? 1000 : 1;
  return Number.parseFloat((parsed * multiplier).toFixed(2));
}

function asRuntimeError(error: unknown): RuntimeError | null {
  if (!error || typeof error !== "object") {
    return null;
  }

  return error as RuntimeError;
}

function runtimeErrorText(error: RuntimeError | null): string {
  return `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
}

function isMissingColumn(error: RuntimeError | null, columnName: string): boolean {
  return error?.code === "42703" && runtimeErrorText(error).includes(columnName.toLowerCase());
}

function isMissingRelation(error: RuntimeError | null, relationName: string): boolean {
  return error?.code === "42P01" && runtimeErrorText(error).includes(relationName.toLowerCase());
}

function isConflictTargetError(error: RuntimeError | null): boolean {
  return error?.code === "42P10";
}

function isUniqueViolation(error: RuntimeError | null): boolean {
  return error?.code === "23505";
}

function normalizeMetaCapiStatus(value: string | null | undefined): MetaCapiStatus | null {
  const normalized = value?.trim().toLowerCase() ?? "";

  if (
    normalized === "pending" ||
    normalized === "sent" ||
    normalized === "failed" ||
    normalized === "retrying" ||
    normalized === "no_config"
  ) {
    return normalized;
  }

  return null;
}

function parseRetryCount(value: number | null | undefined): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }

  return Math.floor(parsed);
}

function parseIsoTimestamp(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isValidSha256Hash(value: string | null | undefined): value is string {
  return typeof value === "string" && SHA256_HEX_REGEX.test(value);
}

function getMetadataString(
  metadata: Record<string, JsonValue> | null | undefined,
  key: string
): string | null {
  if (!metadata) {
    return null;
  }

  const value = metadata[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function getRetryDelayMinutes(retryCount: number): number {
  const safeRetryCount = Math.max(1, retryCount);
  const index = Math.min(safeRetryCount - 1, META_CAPI_BACKOFF_MINUTES.length - 1);
  return META_CAPI_BACKOFF_MINUTES[index] ?? META_CAPI_BACKOFF_MINUTES[META_CAPI_BACKOFF_MINUTES.length - 1];
}

function computeMetaRetryState(currentRetryCount: number): {
  status: MetaCapiStatus;
  retryCount: number;
  nextRetryAt: string | null;
} {
  const nextRetryCount = currentRetryCount + 1;

  if (nextRetryCount <= META_CAPI_MAX_RETRIES) {
    const delayMinutes = getRetryDelayMinutes(nextRetryCount);
    const nextRetryAt = new Date(Date.now() + delayMinutes * 60 * 1000).toISOString();

    return {
      status: "retrying",
      retryCount: nextRetryCount,
      nextRetryAt,
    };
  }

  return {
    status: "failed",
    retryCount: nextRetryCount,
    nextRetryAt: null,
  };
}

function computeCompositeConfidence(edgeTypes: Set<IdentityEdgeType>): number {
  let score = 0;

  for (const edgeType of edgeTypes) {
    score += COMPOSITE_CONFIDENCE_WEIGHTS[edgeType] ?? 0;
  }

  const bounded = Math.max(0, Math.min(1, score));
  return Number.parseFloat(bounded.toFixed(4));
}

function detectOperationalEvent(text: string): OperationalEventMatch | null {
  for (const pattern of OPERATIONAL_PATTERNS) {
    if (!pattern.regex.test(text)) {
      continue;
    }

    return {
      eventType: pattern.eventType,
      eventValue: normalizeEventValue(text),
      patternMatched: pattern.patternMatched,
    };
  }

  return null;
}

function extractRefCode(text: string): string | null {
  const match = text.match(REF_CODE_REGEX);

  if (!match || !match[1]) {
    return null;
  }

  return match[1].toUpperCase();
}

function badRequest(error: string): NextResponse {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.WHATSAPP_WEBHOOK_SECRET?.trim();

  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Configuracao de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const providedSecret = request.headers.get("x-webhook-secret")?.trim() ?? "";

  if (providedSecret !== webhookSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Configuracao de ambiente ausente no servidor." },
      { status: 500 }
    );
  }

  const rateLimit = await checkApiRateLimit({
    supabase,
    scope: WHATSAPP_SCOPE,
    identifier: extractClientIp(request),
    limit: WHATSAPP_RATE_LIMIT,
    windowSeconds: WHATSAPP_RATE_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  let payload: WebhookBody;

  try {
    payload = (await request.json()) as WebhookBody;
  } catch {
    return badRequest("invalid_json");
  }

  const tenantId = asNonEmptyString(payload.tenant_id);
  const rawPhone = asNonEmptyString(payload.phone);
  const rawText = asNonEmptyString(payload.text);
  const provider = normalizeProvider(payload.provider);
  const providerMessageId = asNonEmptyString(payload.provider_message_id);
  const isFromSeller = asBoolean(payload.is_from_seller);
  const ctwaClid = asNonEmptyString(payload.ctwa_clid);
  const messageTimestamp =
    parseMessageTimestamp(payload.message_timestamp) ?? parseMessageTimestamp(payload.occurred_at);

  if (!tenantId || !isValidUuid(tenantId)) {
    return badRequest("tenant_id_invalid");
  }

  if (!rawPhone) {
    return badRequest("phone_required");
  }

  if (!rawText) {
    return badRequest("text_required");
  }

  let phoneNumber: string;

  try {
    phoneNumber = normalizePhoneToE164(rawPhone);
  } catch {
    return badRequest("phone_invalid");
  }

  const trimmedText = rawText.trim();
  const phoneHash = sha256(phoneNumber);

  const eventFingerprint = providerMessageId
    ? sha256(`${tenantId}${providerMessageId}`)
    : sha256(`${tenantId}${phoneNumber}${trimmedText}${provider}`);

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .limit(1)
    .maybeSingle();

  if (tenantError) {
    return NextResponse.json({ error: tenantError.message }, { status: 500 });
  }

  if (!(tenant as TenantRow | null)?.id) {
    return NextResponse.json({ error: "tenant_not_found" }, { status: 404 });
  }

  const refCode = extractRefCode(trimmedText);

  const metadataBase: Record<string, JsonValue> = {
    provider,
    raw_text: trimmedText,
    provider_message_id: providerMessageId,
    event_fingerprint: eventFingerprint,
    source: "webhook",
    seller_message: isFromSeller,
    hashed_phone: phoneHash,
  };

  if (ctwaClid) {
    metadataBase.ctwa_clid = ctwaClid;
  }

  if (messageTimestamp) {
    metadataBase.message_timestamp = messageTimestamp.toISOString();
  }

  const isMessageTooOld = messageTimestamp ? isOlderThanDays(messageTimestamp, MAX_MESSAGE_AGE_DAYS) : false;

  const updateConversationMetaCapiState = async (
    conversationEventId: string,
    params: {
      status: MetaCapiStatus;
      eventId: string | null;
      retryCount: number;
      nextRetryAt: string | null;
    }
  ): Promise<{
    row: ConversationRow | null;
    errorResponse: NextResponse | null;
  }> => {
    const { data: updatedConversationEvent, error: updateError } = await supabase
      .from("conversation_events")
      .update({
        meta_capi_status: params.status,
        meta_capi_event_id: params.eventId,
        retry_count: params.retryCount,
        next_retry_at: params.nextRetryAt,
      })
      .eq("tenant_id", tenantId)
      .eq("id", conversationEventId)
      .select(
        "id, event_type, event_value, metadata, meta_capi_status, meta_capi_event_id, retry_count, next_retry_at"
      )
      .limit(1)
      .maybeSingle();

    if (updateError) {
      return {
        row: null,
        errorResponse: NextResponse.json({ error: updateError.message }, { status: 500 }),
      };
    }

    return {
      row: (updatedConversationEvent as ConversationRow | null) ?? null,
      errorResponse: null,
    };
  };

  const recomputeCompositeConfidenceForIdentity = async (
    identityId: string
  ): Promise<{
    compositeConfidence: number | null;
    errorResponse: NextResponse | null;
  }> => {
    const { data: edgeRows, error: edgeError } = await supabase
      .from("identity_edges")
      .select("edge_type")
      .eq("tenant_id", tenantId)
      .eq("identity_id", identityId);

    const edgeRuntimeError = asRuntimeError(edgeError);

    if (edgeRuntimeError) {
      if (isMissingRelation(edgeRuntimeError, "identity_edges") || isMissingColumn(edgeRuntimeError, "edge_type")) {
        return { compositeConfidence: null, errorResponse: null };
      }

      return {
        compositeConfidence: null,
        errorResponse: NextResponse.json({ error: edgeRuntimeError.message ?? "identity_edges_query_error" }, { status: 500 }),
      };
    }

    const edgeTypes = new Set<IdentityEdgeType>();

    for (const row of (edgeRows as IdentityEdgeRow[] | null) ?? []) {
      const edgeType = asNonEmptyString(row.edge_type);

      if (
        edgeType === "phone_hash" ||
        edgeType === "click_id" ||
        edgeType === "ctwa_clid" ||
        edgeType === "crm_id"
      ) {
        edgeTypes.add(edgeType);
      }
    }

    const compositeConfidence = computeCompositeConfidence(edgeTypes);

    const { data: updatedIdentity, error: updateIdentityError } = await supabase
      .from("identity_map")
      .update({ composite_confidence: compositeConfidence })
      .eq("tenant_id", tenantId)
      .eq("id", identityId)
      .select("composite_confidence")
      .limit(1)
      .maybeSingle();

    const updateRuntimeError = asRuntimeError(updateIdentityError);

    if (updateRuntimeError) {
      if (isMissingColumn(updateRuntimeError, "composite_confidence")) {
        return { compositeConfidence: null, errorResponse: null };
      }

      return {
        compositeConfidence: null,
        errorResponse: NextResponse.json({ error: updateRuntimeError.message ?? "identity_composite_update_error" }, { status: 500 }),
      };
    }

    const persistedComposite = (updatedIdentity as { composite_confidence?: number | null } | null)
      ?.composite_confidence;

    return {
      compositeConfidence:
        typeof persistedComposite === "number"
          ? Number.parseFloat(persistedComposite.toFixed(4))
          : compositeConfidence,
      errorResponse: null,
    };
  };

  const syncIdentityGraphForIdentity = async (params: {
    identityId: string;
    clickId: string | null;
    phoneHash: string;
    ctwaClid: string | null;
    source: "webhook" | "capi" | "crm";
    crmId?: string | null;
  }): Promise<{
    compositeConfidence: number | null;
    errorResponse: NextResponse | null;
  }> => {
    const edgesToUpsert: Array<{
      tenant_id: string;
      identity_id: string;
      edge_type: IdentityEdgeType;
      edge_value: string;
      source: string;
    }> = [
      {
        tenant_id: tenantId,
        identity_id: params.identityId,
        edge_type: "phone_hash",
        edge_value: params.phoneHash,
        source: params.source,
      },
    ];

    const normalizedClickId = asNonEmptyString(params.clickId);

    if (normalizedClickId) {
      edgesToUpsert.push({
        tenant_id: tenantId,
        identity_id: params.identityId,
        edge_type: "click_id",
        edge_value: normalizedClickId,
        source: params.source,
      });
    }

    const normalizedCtwaClid = asNonEmptyString(params.ctwaClid);

    if (normalizedCtwaClid) {
      edgesToUpsert.push({
        tenant_id: tenantId,
        identity_id: params.identityId,
        edge_type: "ctwa_clid",
        edge_value: normalizedCtwaClid,
        source: params.source,
      });
    }

    const normalizedCrmId = asNonEmptyString(params.crmId ?? null);

    if (normalizedCrmId) {
      edgesToUpsert.push({
        tenant_id: tenantId,
        identity_id: params.identityId,
        edge_type: "crm_id",
        edge_value: normalizedCrmId,
        source: params.source,
      });
    }

    const { error: upsertEdgeError } = await supabase
      .from("identity_edges")
      .upsert(edgesToUpsert, { onConflict: "tenant_id,identity_id,edge_type,edge_value" });

    let upsertRuntimeError = asRuntimeError(upsertEdgeError);

    if (upsertRuntimeError && isConflictTargetError(upsertRuntimeError)) {
      // Fallback for environments where the unique conflict target does not exist yet.
      for (const edge of edgesToUpsert) {
        const { data: existingEdge, error: existingEdgeError } = await supabase
          .from("identity_edges")
          .select("id")
          .eq("tenant_id", edge.tenant_id)
          .eq("identity_id", edge.identity_id)
          .eq("edge_type", edge.edge_type)
          .eq("edge_value", edge.edge_value)
          .limit(1)
          .maybeSingle();

        const existingEdgeRuntimeError = asRuntimeError(existingEdgeError);

        if (existingEdgeRuntimeError) {
          if (
            isMissingRelation(existingEdgeRuntimeError, "identity_edges") ||
            isMissingColumn(existingEdgeRuntimeError, "edge_type") ||
            isMissingColumn(existingEdgeRuntimeError, "edge_value")
          ) {
            return { compositeConfidence: null, errorResponse: null };
          }

          return {
            compositeConfidence: null,
            errorResponse: NextResponse.json(
              { error: existingEdgeRuntimeError.message ?? "identity_edge_lookup_error" },
              { status: 500 }
            ),
          };
        }

        if ((existingEdge as { id?: string | null } | null)?.id) {
          continue;
        }

        const { error: insertEdgeError } = await supabase.from("identity_edges").insert(edge);
        const insertEdgeRuntimeError = asRuntimeError(insertEdgeError);

        if (insertEdgeRuntimeError && !isUniqueViolation(insertEdgeRuntimeError)) {
          if (
            isMissingRelation(insertEdgeRuntimeError, "identity_edges") ||
            isMissingColumn(insertEdgeRuntimeError, "edge_type") ||
            isMissingColumn(insertEdgeRuntimeError, "edge_value")
          ) {
            return { compositeConfidence: null, errorResponse: null };
          }

          return {
            compositeConfidence: null,
            errorResponse: NextResponse.json(
              { error: insertEdgeRuntimeError.message ?? "identity_edge_insert_error" },
              { status: 500 }
            ),
          };
        }
      }

      upsertRuntimeError = null;
    }

    if (upsertRuntimeError) {
      if (
        isMissingRelation(upsertRuntimeError, "identity_edges") ||
        isMissingColumn(upsertRuntimeError, "edge_type") ||
        isMissingColumn(upsertRuntimeError, "edge_value")
      ) {
        return { compositeConfidence: null, errorResponse: null };
      }

      return {
        compositeConfidence: null,
        errorResponse: NextResponse.json({ error: upsertRuntimeError.message ?? "identity_edge_upsert_error" }, { status: 500 }),
      };
    }

    return recomputeCompositeConfidenceForIdentity(params.identityId);
  };

  const resolveTenantMetaCapiEnabled = async (): Promise<{
    enabled: boolean;
    errorResponse: NextResponse | null;
  }> => {
    const { data: tenantCapability, error: capabilityError } = await supabase
      .from("tenant_capabilities")
      .select("meta_capi_enabled")
      .eq("tenant_id", tenantId)
      .limit(1)
      .maybeSingle();

    const runtimeError = asRuntimeError(capabilityError);

    if (runtimeError) {
      if (isMissingRelation(runtimeError, "tenant_capabilities") || isMissingColumn(runtimeError, "meta_capi_enabled")) {
        return { enabled: true, errorResponse: null };
      }

      return {
        enabled: false,
        errorResponse: NextResponse.json({ error: runtimeError.message ?? "tenant_capabilities_error" }, { status: 500 }),
      };
    }

    const capabilityRow = (tenantCapability as TenantCapabilityRow | null) ?? null;

    if (capabilityRow && capabilityRow.meta_capi_enabled === false) {
      return { enabled: false, errorResponse: null };
    }

    return { enabled: true, errorResponse: null };
  };

  const queryMetaAdAccountByDimension = async (
    dimension: "platform" | "provider"
  ): Promise<{
    row: AdAccountRow | null;
    error: RuntimeError | null;
  }> => {
    const selectColumns = "id, pixel_id, access_token, test_event_code, status, metadata";

    let queryResult = await supabase
      .from("ad_accounts")
      .select(selectColumns)
      .eq("tenant_id", tenantId)
      .eq(dimension, "meta")
      .eq("active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let runtimeError = asRuntimeError(queryResult.error);
    let row = (queryResult.data as AdAccountRow | null) ?? null;

    if (runtimeError && isMissingColumn(runtimeError, "active")) {
      queryResult = await supabase
        .from("ad_accounts")
        .select(selectColumns)
        .eq("tenant_id", tenantId)
        .eq(dimension, "meta")
        .in("status", ["active", "connected", "syncing"])
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      runtimeError = asRuntimeError(queryResult.error);
      row = (queryResult.data as AdAccountRow | null) ?? null;

      if (runtimeError && isMissingColumn(runtimeError, "status")) {
        queryResult = await supabase
          .from("ad_accounts")
          .select(selectColumns)
          .eq("tenant_id", tenantId)
          .eq(dimension, "meta")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        runtimeError = asRuntimeError(queryResult.error);
        row = (queryResult.data as AdAccountRow | null) ?? null;
      }
    }

    return {
      row,
      error: runtimeError,
    };
  };

  const resolveMetaAdAccount = async (): Promise<{
    adAccount: AdAccountRow | null;
    errorResponse: NextResponse | null;
  }> => {
    const byPlatform = await queryMetaAdAccountByDimension("platform");

    if (byPlatform.error && !isMissingColumn(byPlatform.error, "platform")) {
      return {
        adAccount: null,
        errorResponse: NextResponse.json({ error: byPlatform.error.message ?? "ad_account_query_error" }, { status: 500 }),
      };
    }

    if (byPlatform.row) {
      return {
        adAccount: byPlatform.row,
        errorResponse: null,
      };
    }

    const byProvider = await queryMetaAdAccountByDimension("provider");

    if (byProvider.error && !isMissingColumn(byProvider.error, "provider")) {
      return {
        adAccount: null,
        errorResponse: NextResponse.json({ error: byProvider.error.message ?? "ad_account_query_error" }, { status: 500 }),
      };
    }

    return {
      adAccount: byProvider.row,
      errorResponse: null,
    };
  };

  const resolveTrackingLinkUrlByClickId = async (
    clickId: string | null
  ): Promise<{
    trackingLinkUrl: string | null;
    errorResponse: NextResponse | null;
  }> => {
    if (!clickId) {
      return { trackingLinkUrl: null, errorResponse: null };
    }

    const { data: clickRow, error: clickRowError } = await supabase
      .from("click_events")
      .select("metadata")
      .eq("tenant_id", tenantId)
      .eq("click_id", clickId)
      .order("clicked_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clickRowError) {
      return {
        trackingLinkUrl: null,
        errorResponse: NextResponse.json({ error: clickRowError.message }, { status: 500 }),
      };
    }

    const metadata = ((clickRow as { metadata?: Record<string, JsonValue> | null } | null)?.metadata ?? null) as
      | Record<string, JsonValue>
      | null;

    return {
      trackingLinkUrl: getMetadataString(metadata, "tracking_link_url"),
      errorResponse: null,
    };
  };

  const syncPurchaseToMetaCapi = async (params: {
    conversationEvent: ConversationRow;
    eventValue: number;
    clickId: string | null;
    refCode: string | null;
  }): Promise<{
    updatedConversation: ConversationRow | null;
    errorResponse: NextResponse | null;
  }> => {
    const currentMetaStatus = normalizeMetaCapiStatus(params.conversationEvent.meta_capi_status);
    const currentRetryCount = parseRetryCount(params.conversationEvent.retry_count);
    const nextRetryAt = parseIsoTimestamp(params.conversationEvent.next_retry_at ?? null);

    if (currentMetaStatus === "sent") {
      return { updatedConversation: params.conversationEvent, errorResponse: null };
    }

    if (currentMetaStatus === "retrying" && nextRetryAt && nextRetryAt.getTime() > Date.now()) {
      return { updatedConversation: params.conversationEvent, errorResponse: null };
    }

    const metadata = params.conversationEvent.metadata ?? null;
    const hashedPhoneForCapi = getMetadataString(metadata, "hashed_phone") ?? phoneHash;

    if (!isValidSha256Hash(hashedPhoneForCapi)) {
      const failedUpdate = await updateConversationMetaCapiState(params.conversationEvent.id, {
        status: "failed",
        eventId: asNonEmptyString(params.conversationEvent.meta_capi_event_id) ?? null,
        retryCount: currentRetryCount,
        nextRetryAt: null,
      });

      return {
        updatedConversation: failedUpdate.row,
        errorResponse: failedUpdate.errorResponse,
      };
    }

    const capability = await resolveTenantMetaCapiEnabled();

    if (capability.errorResponse) {
      return {
        updatedConversation: null,
        errorResponse: capability.errorResponse,
      };
    }

    if (!capability.enabled) {
      const noConfigUpdate = await updateConversationMetaCapiState(params.conversationEvent.id, {
        status: "no_config",
        eventId: asNonEmptyString(params.conversationEvent.meta_capi_event_id) ?? null,
        retryCount: currentRetryCount,
        nextRetryAt: null,
      });

      return {
        updatedConversation: noConfigUpdate.row,
        errorResponse: noConfigUpdate.errorResponse,
      };
    }

    const adAccountResolution = await resolveMetaAdAccount();

    if (adAccountResolution.errorResponse) {
      return {
        updatedConversation: null,
        errorResponse: adAccountResolution.errorResponse,
      };
    }

    const adAccount = adAccountResolution.adAccount;

    if (!adAccount) {
      const noConfigUpdate = await updateConversationMetaCapiState(params.conversationEvent.id, {
        status: "no_config",
        eventId: asNonEmptyString(params.conversationEvent.meta_capi_event_id) ?? null,
        retryCount: currentRetryCount,
        nextRetryAt: null,
      });

      return {
        updatedConversation: noConfigUpdate.row,
        errorResponse: noConfigUpdate.errorResponse,
      };
    }

    const pixelId =
      asNonEmptyString(adAccount.pixel_id) ??
      getMetadataString(adAccount.metadata, "pixel_id") ??
      getMetadataString(adAccount.metadata, "meta_pixel_id");
    const accessToken = asNonEmptyString(adAccount.access_token);
    const testEventCode =
      asNonEmptyString(adAccount.test_event_code) ?? getMetadataString(adAccount.metadata, "test_event_code");

    if (!pixelId || !accessToken) {
      const noConfigUpdate = await updateConversationMetaCapiState(params.conversationEvent.id, {
        status: "no_config",
        eventId: asNonEmptyString(params.conversationEvent.meta_capi_event_id) ?? null,
        retryCount: currentRetryCount,
        nextRetryAt: null,
      });

      return {
        updatedConversation: noConfigUpdate.row,
        errorResponse: noConfigUpdate.errorResponse,
      };
    }

    let trackingLinkUrl = getMetadataString(metadata, "tracking_link_url");

    if (!trackingLinkUrl) {
      const trackingLinkResult = await resolveTrackingLinkUrlByClickId(params.clickId);

      if (trackingLinkResult.errorResponse) {
        return {
          updatedConversation: null,
          errorResponse: trackingLinkResult.errorResponse,
        };
      }

      trackingLinkUrl = trackingLinkResult.trackingLinkUrl;
    }

    const eventSourceUrl =
      getMetadataString(metadata, "ctwa_clid") ?? ctwaClid ?? trackingLinkUrl ?? null;
    const contentId = params.clickId ?? params.refCode ?? getMetadataString(metadata, "ref_code");
    const deterministicEventId =
      asNonEmptyString(params.conversationEvent.meta_capi_event_id) ??
      `oa_purchase_${params.conversationEvent.id.replace(/-/g, "")}`;
    const eventTimeSeconds = Math.floor((messageTimestamp ?? new Date()).getTime() / 1000);

    const capiEventPayload: Record<string, unknown> = {
      event_name: "Purchase",
      event_time: eventTimeSeconds,
      event_id: deterministicEventId,
      action_source: "website",
      user_data: {
        ph: [hashedPhoneForCapi],
      },
      custom_data: {
        value: params.eventValue,
        currency: "BRL",
        content_ids: contentId ? [contentId] : [],
        content_type: "product",
      },
    };

    if (eventSourceUrl) {
      capiEventPayload.event_source_url = eventSourceUrl;
    }

    if (testEventCode) {
      capiEventPayload.test_event_code = testEventCode;
    }

    const capiRequestBody: Record<string, unknown> = {
      data: [capiEventPayload],
    };

    if (testEventCode) {
      capiRequestBody.test_event_code = testEventCode;
    }

    const configuredMetaGraphBaseUrl =
      process.env.META_CAPI_GRAPH_BASE_URL?.trim().replace(/\/+$/, "") || "https://graph.facebook.com";
    const graphUrl = `${configuredMetaGraphBaseUrl}/${META_CAPI_GRAPH_VERSION}/${encodeURIComponent(pixelId)}/events`;

    let responseText = "";
    let responseOk = false;
    let responseBody: Record<string, unknown> | null = null;

    try {
      const capiResponse = await fetch(graphUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(capiRequestBody),
      });

      responseOk = capiResponse.ok;
      responseText = await capiResponse.text();

      if (responseText) {
        try {
          responseBody = JSON.parse(responseText) as Record<string, unknown>;
        } catch {
          responseBody = null;
        }
      }
    } catch {
      responseOk = false;
    }

    if (responseOk) {
      let returnedMetaEventId: string | null = null;
      const responseEvents = Array.isArray(responseBody?.events)
        ? (responseBody?.events as unknown[])
        : null;

      if (responseEvents && responseEvents.length > 0) {
        const firstEvent = responseEvents[0];

        if (firstEvent && typeof firstEvent === "object") {
          const candidate = (firstEvent as { event_id?: unknown }).event_id;

          if (typeof candidate === "string" && candidate.trim().length > 0) {
            returnedMetaEventId = candidate.trim();
          }
        }
      }

      const sentUpdate = await updateConversationMetaCapiState(params.conversationEvent.id, {
        status: "sent",
        eventId: returnedMetaEventId ?? deterministicEventId,
        retryCount: 0,
        nextRetryAt: null,
      });

      return {
        updatedConversation: sentUpdate.row,
        errorResponse: sentUpdate.errorResponse,
      };
    }

    const retryState = computeMetaRetryState(currentRetryCount);

    const failedUpdate = await updateConversationMetaCapiState(params.conversationEvent.id, {
      status: retryState.status,
      eventId: deterministicEventId,
      retryCount: retryState.retryCount,
      nextRetryAt: retryState.nextRetryAt,
    });

    return {
      updatedConversation: failedUpdate.row,
      errorResponse: failedUpdate.errorResponse,
    };
  };

  const processOperationalEventForIdentity = async (
    identityId: string,
    clickId: string | null,
    identityConfidence: number,
    currentRefCode: string | null
  ): Promise<{
    operationalEvent: OperationalEventResponse | null;
    errorResponse: NextResponse | null;
  }> => {
    if (!isFromSeller || identityConfidence < 0.5 || isMessageTooOld) {
      return { operationalEvent: null, errorResponse: null };
    }

    const detectedOperationalEvent = detectOperationalEvent(trimmedText);

    if (!detectedOperationalEvent) {
      return { operationalEvent: null, errorResponse: null };
    }

    const { data: latestConversationEvent, error: latestConversationError } = await supabase
      .from("conversation_events")
      .select("id, event_type, event_value")
      .eq("identity_id", identityId)
      .order("occurred_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestConversationError) {
      return {
        operationalEvent: null,
        errorResponse: NextResponse.json({ error: latestConversationError.message }, { status: 500 }),
      };
    }

    let eventValue = detectedOperationalEvent.eventValue;

    if (detectedOperationalEvent.eventType === "quote_approved" && eventValue === null) {
      const { data: latestQuoteEvent, error: latestQuoteError } = await supabase
        .from("conversation_events")
        .select("event_value")
        .eq("identity_id", identityId)
        .in("event_type", ["quote_sent", "quote_request"])
        .not("event_value", "is", null)
        .order("occurred_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestQuoteError) {
        return {
          operationalEvent: null,
          errorResponse: NextResponse.json({ error: latestQuoteError.message }, { status: 500 }),
        };
      }

      eventValue = (latestQuoteEvent as ConversationRow | null)?.event_value ?? null;
    }

    let existingOperationalEventQuery = supabase
      .from("conversation_events")
      .select(
        "id, event_type, event_value, metadata, meta_capi_status, meta_capi_event_id, retry_count, next_retry_at"
      )
      .eq("tenant_id", tenantId)
      .eq("identity_id", identityId)
      .eq("event_type", detectedOperationalEvent.eventType)
      .limit(1);

    if (providerMessageId) {
      existingOperationalEventQuery = existingOperationalEventQuery.filter(
        "metadata->>provider_message_id",
        "eq",
        providerMessageId
      );
    } else {
      existingOperationalEventQuery = existingOperationalEventQuery.filter(
        "metadata->>event_fingerprint",
        "eq",
        eventFingerprint
      );
    }

    const { data: existingOperationalEvent, error: existingOperationalEventError } =
      await existingOperationalEventQuery.maybeSingle();

    if (existingOperationalEventError) {
      return {
        operationalEvent: null,
        errorResponse: NextResponse.json(
          { error: existingOperationalEventError.message },
          { status: 500 }
        ),
      };
    }

    let operationalConversationEvent = (existingOperationalEvent as ConversationRow | null) ?? null;

    if (!operationalConversationEvent?.id) {
      const latestEvent = (latestConversationEvent as ConversationRow | null) ?? null;

      const { data: insertedOperationalEvent, error: insertOperationalEventError } = await supabase
        .from("conversation_events")
        .insert({
          tenant_id: tenantId,
          identity_id: identityId,
          click_id: clickId,
          phone_number: phoneNumber,
          event_type: detectedOperationalEvent.eventType,
          event_value: eventValue,
          inference_method: "regex_pattern",
          inference_confidence: OPERATIONAL_INFERENCE_CONFIDENCE,
          metadata: {
            pattern_matched: detectedOperationalEvent.patternMatched,
            raw_text: trimmedText,
            seller_message: true,
            provider,
            provider_message_id: providerMessageId,
            event_fingerprint: eventFingerprint,
            hashed_phone: phoneHash,
            ctwa_clid: ctwaClid,
            ref_code: currentRefCode,
            previous_event_type: latestEvent?.event_type ?? null,
          },
        })
        .select(
          "id, event_type, event_value, metadata, meta_capi_status, meta_capi_event_id, retry_count, next_retry_at"
        )
        .limit(1)
        .maybeSingle();

      if (insertOperationalEventError) {
        return {
          operationalEvent: null,
          errorResponse: NextResponse.json(
            { error: insertOperationalEventError.message },
            { status: 500 }
          ),
        };
      }

      operationalConversationEvent = (insertedOperationalEvent as ConversationRow | null) ?? null;
    }

    if (!operationalConversationEvent?.id) {
      return {
        operationalEvent: null,
        errorResponse: NextResponse.json({ error: "operational_event_insert_failed" }, { status: 500 }),
      };
    }

    if (detectedOperationalEvent.eventType === "purchase_confirmed") {
      if (!eventValue || eventValue <= 0) {
        const invalidValueUpdate = await updateConversationMetaCapiState(operationalConversationEvent.id, {
          status: "failed",
          eventId: asNonEmptyString(operationalConversationEvent.meta_capi_event_id) ?? null,
          retryCount: parseRetryCount(operationalConversationEvent.retry_count),
          nextRetryAt: null,
        });

        if (invalidValueUpdate.errorResponse) {
          return {
            operationalEvent: null,
            errorResponse: invalidValueUpdate.errorResponse,
          };
        }

        operationalConversationEvent = invalidValueUpdate.row ?? operationalConversationEvent;
      } else {
        const capiSyncResult = await syncPurchaseToMetaCapi({
          conversationEvent: operationalConversationEvent,
          eventValue,
          clickId,
          refCode: currentRefCode,
        });

        if (capiSyncResult.errorResponse) {
          return {
            operationalEvent: null,
            errorResponse: capiSyncResult.errorResponse,
          };
        }

        operationalConversationEvent = capiSyncResult.updatedConversation ?? operationalConversationEvent;
      }
    }

    return {
      operationalEvent: {
        event_type: detectedOperationalEvent.eventType,
        event_value: operationalConversationEvent.event_value ?? eventValue,
        inference_confidence: OPERATIONAL_INFERENCE_CONFIDENCE,
        meta_capi_status: normalizeMetaCapiStatus(operationalConversationEvent.meta_capi_status),
        meta_capi_event_id: asNonEmptyString(operationalConversationEvent.meta_capi_event_id) ?? null,
        retry_count: parseRetryCount(operationalConversationEvent.retry_count),
        next_retry_at: operationalConversationEvent.next_retry_at ?? null,
      },
      errorResponse: null,
    };
  };

  let latestClick: ClickEventRow | null = null;
  let resolvedRefCode = refCode;

  if (refCode) {
    const { data: clickEvent, error: clickError } = await supabase
      .from("click_events")
      .select("click_id, ref_code, ctwa_clid")
      .eq("tenant_id", tenantId)
      .eq("ref_code", refCode)
      .order("clicked_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clickError) {
      return NextResponse.json({ error: clickError.message }, { status: 500 });
    }

    latestClick = (clickEvent as ClickEventRow | null) ?? null;
  }

  if (!latestClick?.click_id && ctwaClid) {
    const { data: clickByCtwa, error: clickByCtwaError } = await supabase
      .from("click_events")
      .select("click_id, ref_code, ctwa_clid")
      .eq("tenant_id", tenantId)
      .eq("ctwa_clid", ctwaClid)
      .order("clicked_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clickByCtwaError) {
      return NextResponse.json({ error: clickByCtwaError.message }, { status: 500 });
    }

    latestClick = (clickByCtwa as ClickEventRow | null) ?? null;

    if (!resolvedRefCode && latestClick?.ref_code) {
      resolvedRefCode = latestClick.ref_code;
    }
  }

  if (latestClick?.click_id) {
    const { data: existingIdentity, error: existingIdentityError } = await supabase
      .from("identity_map")
      .select("id, click_id, confidence, composite_confidence")
      .eq("tenant_id", tenantId)
      .eq("click_id", latestClick.click_id)
      .gte("confidence", 0.5)
      .order("matched_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingIdentityError) {
      return NextResponse.json({ error: existingIdentityError.message }, { status: 500 });
    }

    const matchedIdentity = (existingIdentity as IdentityMatchRow | null) ?? null;
    let identityId = matchedIdentity?.id ?? null;
    const identityWasCreated = !identityId;

    if (!identityId) {
      const { data: insertedIdentity, error: insertIdentityError } = await supabase
        .from("identity_map")
        .insert({
          tenant_id: tenantId,
          click_id: latestClick.click_id,
          ref_code: resolvedRefCode,
          phone_number: phoneNumber,
          phone_hash: phoneHash,
          match_method: refCode ? "prefill_code" : "ctwa_clid",
          confidence: 1.0,
          metadata: metadataBase,
        })
        .select("id")
        .limit(1)
        .maybeSingle();

      if (insertIdentityError) {
        return NextResponse.json({ error: insertIdentityError.message }, { status: 500 });
      }

      identityId = (insertedIdentity as { id: string } | null)?.id ?? null;

      if (!identityId) {
        return NextResponse.json(
          { error: "identity_insert_failed" },
          { status: 500 }
        );
      }
    }

    const baseConfidence = matchedIdentity?.confidence ?? 1;
    const identityConfidence = ctwaClid ? 1.0 : Math.max(0, Number(baseConfidence));
    let compositeConfidence =
      typeof matchedIdentity?.composite_confidence === "number"
        ? Number.parseFloat(matchedIdentity.composite_confidence.toFixed(4))
        : null;

    const identityGraphSync = await syncIdentityGraphForIdentity({
      identityId,
      clickId: latestClick.click_id,
      phoneHash,
      ctwaClid: ctwaClid ?? latestClick.ctwa_clid ?? null,
      source: "webhook",
    });

    if (identityGraphSync.errorResponse) {
      return identityGraphSync.errorResponse;
    }

    if (typeof identityGraphSync.compositeConfidence === "number") {
      compositeConfidence = identityGraphSync.compositeConfidence;
    }

    const { data: existingConversation, error: existingConversationError } = await supabase
      .from("conversation_events")
      .select("id")
      .eq("identity_id", identityId)
      .eq("event_type", "contact")
      .limit(1)
      .maybeSingle();

    if (existingConversationError) {
      return NextResponse.json({ error: existingConversationError.message }, { status: 500 });
    }

    const contactEvent = (existingConversation as ConversationRow | null) ?? null;

    if (!contactEvent?.id) {
      const { error: insertConversationError } = await supabase
        .from("conversation_events")
        .insert({
          tenant_id: tenantId,
          identity_id: identityId,
          click_id: latestClick.click_id,
          phone_number: phoneNumber,
          event_type: "contact",
          metadata: {
            provider,
            raw_text: trimmedText,
            ingestion_source: "webhook",
            provider_message_id: providerMessageId,
            event_fingerprint: eventFingerprint,
            hashed_phone: phoneHash,
            seller_message: isFromSeller,
            ctwa_clid: ctwaClid,
          },
        });

      if (insertConversationError) {
        return NextResponse.json({ error: insertConversationError.message }, { status: 500 });
      }
    }

    const operationalProcessing = await processOperationalEventForIdentity(
      identityId,
      latestClick.click_id,
      identityConfidence,
      resolvedRefCode
    );

    if (operationalProcessing.errorResponse) {
      return operationalProcessing.errorResponse;
    }

    const matchedPayload = {
      matched: true,
      click_id: latestClick.click_id,
      ref_code: resolvedRefCode,
      confidence: identityConfidence,
      identity_id: identityId,
      identity_match: {
        matched: true,
        confidence: identityConfidence,
        identity_id: identityId,
        composite_confidence: compositeConfidence,
      },
      composite_confidence: compositeConfidence,
      operational_event: operationalProcessing.operationalEvent,
    };

    return NextResponse.json(matchedPayload, { status: identityWasCreated ? 201 : 200 });
  }

  const { data: phoneMatchedIdentity, error: phoneMatchError } = await supabase
    .from("identity_map")
    .select("id, click_id, confidence, ref_code, composite_confidence")
    .eq("tenant_id", tenantId)
    .eq("phone_hash", phoneHash)
    .gte("confidence", 0.5)
    .order("matched_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (phoneMatchError) {
    return NextResponse.json({ error: phoneMatchError.message }, { status: 500 });
  }

  const fallbackIdentity = (phoneMatchedIdentity as IdentityMatchRow | null) ?? null;

  if (fallbackIdentity?.id) {
    const fallbackConfidence = ctwaClid ? 1.0 : Math.max(0, Number(fallbackIdentity.confidence ?? 0));
    const fallbackRefCode = resolvedRefCode ?? fallbackIdentity.ref_code;
    let compositeConfidence =
      typeof fallbackIdentity.composite_confidence === "number"
        ? Number.parseFloat(fallbackIdentity.composite_confidence.toFixed(4))
        : null;

    const identityGraphSync = await syncIdentityGraphForIdentity({
      identityId: fallbackIdentity.id,
      clickId: fallbackIdentity.click_id,
      phoneHash,
      ctwaClid,
      source: "webhook",
    });

    if (identityGraphSync.errorResponse) {
      return identityGraphSync.errorResponse;
    }

    if (typeof identityGraphSync.compositeConfidence === "number") {
      compositeConfidence = identityGraphSync.compositeConfidence;
    }

    const { data: existingConversation, error: existingConversationError } = await supabase
      .from("conversation_events")
      .select("id")
      .eq("identity_id", fallbackIdentity.id)
      .eq("event_type", "contact")
      .limit(1)
      .maybeSingle();

    if (existingConversationError) {
      return NextResponse.json({ error: existingConversationError.message }, { status: 500 });
    }

    if (!(existingConversation as ConversationRow | null)?.id) {
      const { error: insertConversationError } = await supabase
        .from("conversation_events")
        .insert({
          tenant_id: tenantId,
          identity_id: fallbackIdentity.id,
          click_id: fallbackIdentity.click_id,
          phone_number: phoneNumber,
          event_type: "contact",
          metadata: {
            provider,
            raw_text: trimmedText,
            ingestion_source: "webhook",
            provider_message_id: providerMessageId,
            event_fingerprint: eventFingerprint,
            hashed_phone: phoneHash,
            seller_message: isFromSeller,
            ctwa_clid: ctwaClid,
          },
        });

      if (insertConversationError) {
        return NextResponse.json({ error: insertConversationError.message }, { status: 500 });
      }
    }

    const operationalProcessing = await processOperationalEventForIdentity(
      fallbackIdentity.id,
      fallbackIdentity.click_id,
      fallbackConfidence,
      fallbackRefCode
    );

    if (operationalProcessing.errorResponse) {
      return operationalProcessing.errorResponse;
    }

    return NextResponse.json(
      {
        matched: true,
        click_id: fallbackIdentity.click_id,
        ref_code: fallbackRefCode,
        confidence: fallbackConfidence,
        identity_id: fallbackIdentity.id,
        identity_match: {
          matched: true,
          confidence: fallbackConfidence,
          identity_id: fallbackIdentity.id,
          composite_confidence: compositeConfidence,
        },
        composite_confidence: compositeConfidence,
        operational_event: operationalProcessing.operationalEvent,
      },
      { status: 200 }
    );
  }

  const { data: pendingNoRefIdentity, error: pendingNoRefError } = await supabase
    .from("identity_map")
    .insert({
      tenant_id: tenantId,
      click_id: null,
      ref_code: null,
      phone_number: phoneNumber,
      phone_hash: phoneHash,
      match_method: "pending",
      confidence: 0,
      metadata: metadataBase,
    })
    .select("id")
    .limit(1)
    .maybeSingle();

  if (pendingNoRefError) {
    return NextResponse.json({ error: pendingNoRefError.message }, { status: 500 });
  }

  const pendingIdentityId = (pendingNoRefIdentity as { id?: string | null } | null)?.id ?? null;

  if (pendingIdentityId) {
    const pendingGraphSync = await syncIdentityGraphForIdentity({
      identityId: pendingIdentityId,
      clickId: null,
      phoneHash,
      ctwaClid,
      source: "webhook",
    });

    if (pendingGraphSync.errorResponse) {
      return pendingGraphSync.errorResponse;
    }
  }

  return NextResponse.json(
    {
      matched: false,
      ref_code: resolvedRefCode,
      click_id: null,
      confidence: 0,
      identity_id: null,
      identity_match: {
        matched: false,
        confidence: 0,
        identity_id: null,
      },
      operational_event: null,
    },
    { status: 200 }
  );
}
