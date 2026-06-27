import { createHash } from "node:crypto";

export type WhatsappSaleCandidateState =
  | "candidate_created"
  | "candidate_duplicate"
  | "candidate_rejected"
  | "candidate_blocked"
  | "candidate_review_required";

export type WhatsappSaleCandidateEvidenceLevel =
  | "none"
  | "weak"
  | "structured"
  | "confirmed_manual"
  | "blocked";

export type WhatsappSaleCandidateReasonCode =
  | "candidate_created_structured"
  | "candidate_duplicate_provider_message"
  | "candidate_missing_tenant_scope"
  | "candidate_missing_provider_message_id"
  | "candidate_public_tenant_payload_blocked"
  | "candidate_prohibited_payload_field"
  | "candidate_invalid_amount"
  | "candidate_currency_unsupported"
  | "candidate_parser_invalid"
  | "candidate_review_required_ambiguous_text"
  | "candidate_free_text_unstructured"
  | "candidate_tracking_missing"
  | "candidate_order_write_forbidden"
  | "candidate_attribution_write_forbidden"
  | "candidate_radar_write_forbidden";

export type WhatsappSaleCandidateParserStatus = "parsed" | "ambiguous" | "invalid";

export type BuildWhatsappSaleCandidateDecisionInput = {
  tenantId?: string | null;
  mappingId?: string | null;
  salesSourceId?: string | null;
  phoneNumberId?: string | null;
  businessAccountId?: string | null;
  providerMessageId?: string | null;
  messageId?: string | null;
  messageType?: string | null;
  messageText?: string | null;
  shortRef?: string | null;
  trackingId?: string | null;
  amount?: number | null;
  currency?: string | null;
  parserStatus?: WhatsappSaleCandidateParserStatus | null;
  parserAction?: string | null;
  parserReason?: string | null;
  payloadDigest?: string | null;
  fromPhoneHash?: string | null;
  receivedAt?: string | null;
  idempotencyKey?: string | null;
  isDuplicate?: boolean | null;
  publicTenantId?: string | null;
  attemptedWriteTargets?: Array<"order" | "attribution" | "radar" | "receipt_core" | "auto_receipt">;
  [key: string]: unknown;
};

export type WhatsappSaleCandidateSafeEvidence = {
  tenantId?: string;
  mappingId?: string;
  salesSourceId?: string;
  phoneNumberId?: string;
  businessAccountId?: string;
  providerMessageId?: string;
  messageId?: string;
  messageType?: string;
  shortRef?: string;
  trackingId?: string;
  amount?: number;
  currency?: "BRL";
  parserStatus?: WhatsappSaleCandidateParserStatus;
  parserAction?: string;
  parserReason?: string;
  payloadDigest?: string;
  fromPhoneHash?: string;
  receivedAt?: string;
  messageTextExcerpt?: string;
  messageTextHash?: string;
};

export type WhatsappSaleCandidateDecision = {
  ok: boolean;
  state: WhatsappSaleCandidateState;
  reasonCode: WhatsappSaleCandidateReasonCode;
  evidenceLevel: WhatsappSaleCandidateEvidenceLevel;
  saleConfirmed: false;
  canWriteOrder: false;
  canWriteAttribution: false;
  canEnterRadar: false;
  canAutoReceipt: false;
  idempotencyKey?: string;
  safeEvidence: WhatsappSaleCandidateSafeEvidence;
  blockedReasons?: WhatsappSaleCandidateReasonCode[];
  warnings?: string[];
};

const MESSAGE_EXCERPT_LIMIT = 32;
const FORBIDDEN_INPUT_KEYS = new Set([
  "tenant_id",
  "tenant-id",
  "x-tenant-id",
  "xTenantId",
  "rawPayload",
  "raw_payload",
  "payload",
  "fromPhone",
  "from_phone",
  "phone",
  "accessToken",
  "access_token",
  "appSecret",
  "app_secret",
  "verifyToken",
  "verify_token",
  "revenueConfirmed",
  "confirmedRevenue",
  "attributionResult",
  "radarDecision",
]);

function trimmed(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const valueTrimmed = value.trim();
  return valueTrimmed.length > 0 && valueTrimmed === value ? valueTrimmed : undefined;
}

function hasAnyForbiddenKey(input: Record<string, unknown>): boolean {
  return Object.keys(input).some((key) => FORBIDDEN_INPUT_KEYS.has(key));
}

function hasPublicTenantPayload(input: BuildWhatsappSaleCandidateDecisionInput): boolean {
  return Boolean(trimmed(input.publicTenantId)) || Object.prototype.hasOwnProperty.call(input, "tenant_id");
}

function findForbiddenWriteTarget(
  input: BuildWhatsappSaleCandidateDecisionInput
): WhatsappSaleCandidateReasonCode | null {
  const targets = new Set(input.attemptedWriteTargets ?? []);
  if (targets.has("order") || input.canWriteOrder === true) return "candidate_order_write_forbidden";
  if (targets.has("attribution") || input.canWriteAttribution === true) {
    return "candidate_attribution_write_forbidden";
  }
  if (targets.has("radar") || input.canEnterRadar === true) return "candidate_radar_write_forbidden";
  if (targets.has("receipt_core") || targets.has("auto_receipt") || input.canAutoReceipt === true) {
    return "candidate_order_write_forbidden";
  }
  return null;
}

function messageExcerpt(value: string): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized.length <= MESSAGE_EXCERPT_LIMIT
    ? normalized
    : `${normalized.slice(0, MESSAGE_EXCERPT_LIMIT)}...`;
}

function messageHash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function isSafeDigest(value: string): boolean {
  return /^(?:sha256:)?[a-f0-9]{64}$/i.test(value);
}

function buildIdempotencyKey(params: {
  tenantId?: string;
  mappingId?: string;
  providerMessageId?: string;
}): string | undefined {
  if (!params.tenantId || !params.mappingId || !params.providerMessageId) return undefined;
  return `${params.tenantId}:${params.mappingId}:${params.providerMessageId}`;
}

function baseDecision(
  params: Omit<WhatsappSaleCandidateDecision, "saleConfirmed" | "canWriteOrder" | "canWriteAttribution" | "canEnterRadar" | "canAutoReceipt">
): WhatsappSaleCandidateDecision {
  return {
    ...params,
    saleConfirmed: false,
    canWriteOrder: false,
    canWriteAttribution: false,
    canEnterRadar: false,
    canAutoReceipt: false,
  };
}

function buildSafeEvidence(input: BuildWhatsappSaleCandidateDecisionInput): WhatsappSaleCandidateSafeEvidence {
  const providerMessageId = trimmed(input.providerMessageId) ?? trimmed(input.messageId);
  const currency = trimmed(input.currency)?.toUpperCase();
  const messageText = trimmed(input.messageText);

  return {
    ...(trimmed(input.tenantId) ? { tenantId: trimmed(input.tenantId) } : {}),
    ...(trimmed(input.mappingId) ? { mappingId: trimmed(input.mappingId) } : {}),
    ...(trimmed(input.salesSourceId) ? { salesSourceId: trimmed(input.salesSourceId) } : {}),
    ...(trimmed(input.phoneNumberId) ? { phoneNumberId: trimmed(input.phoneNumberId) } : {}),
    ...(trimmed(input.businessAccountId) ? { businessAccountId: trimmed(input.businessAccountId) } : {}),
    ...(providerMessageId ? { providerMessageId } : {}),
    ...(trimmed(input.messageId) ? { messageId: trimmed(input.messageId) } : {}),
    ...(trimmed(input.messageType) ? { messageType: trimmed(input.messageType) } : {}),
    ...(trimmed(input.shortRef) ? { shortRef: trimmed(input.shortRef) } : {}),
    ...(trimmed(input.trackingId) ? { trackingId: trimmed(input.trackingId) } : {}),
    ...(typeof input.amount === "number" && Number.isFinite(input.amount) ? { amount: input.amount } : {}),
    ...(currency === "BRL" ? { currency: "BRL" as const } : {}),
    ...(input.parserStatus ? { parserStatus: input.parserStatus } : {}),
    ...(trimmed(input.parserAction) ? { parserAction: trimmed(input.parserAction) } : {}),
    ...(trimmed(input.parserReason) ? { parserReason: trimmed(input.parserReason) } : {}),
    ...(trimmed(input.payloadDigest) && isSafeDigest(trimmed(input.payloadDigest) as string)
      ? { payloadDigest: trimmed(input.payloadDigest) }
      : {}),
    ...(trimmed(input.fromPhoneHash) && isSafeDigest(trimmed(input.fromPhoneHash) as string)
      ? { fromPhoneHash: trimmed(input.fromPhoneHash) }
      : {}),
    ...(trimmed(input.receivedAt) ? { receivedAt: trimmed(input.receivedAt) } : {}),
    ...(messageText
      ? {
          messageTextExcerpt: messageExcerpt(messageText),
          messageTextHash: messageHash(messageText),
        }
      : {}),
  };
}

export function buildWhatsappSaleCandidateDecision(
  input: BuildWhatsappSaleCandidateDecisionInput
): WhatsappSaleCandidateDecision {
  const tenantId = trimmed(input.tenantId);
  const mappingId = trimmed(input.mappingId);
  const salesSourceId = trimmed(input.salesSourceId);
  const phoneNumberId = trimmed(input.phoneNumberId);
  const providerMessageId = trimmed(input.providerMessageId) ?? trimmed(input.messageId);
  const shortRef = trimmed(input.shortRef);
  const trackingId = trimmed(input.trackingId);
  const currency = trimmed(input.currency)?.toUpperCase() ?? "BRL";
  const idempotencyKey =
    trimmed(input.idempotencyKey) ?? buildIdempotencyKey({ tenantId, mappingId, providerMessageId });
  const safeEvidence = buildSafeEvidence(input);
  const warnings: string[] = [];

  const forbiddenWriteTarget = findForbiddenWriteTarget(input);
  if (forbiddenWriteTarget) {
    return baseDecision({
      ok: false,
      state: "candidate_blocked",
      reasonCode: forbiddenWriteTarget,
      evidenceLevel: "blocked",
      safeEvidence,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      blockedReasons: [forbiddenWriteTarget],
    });
  }

  if (hasPublicTenantPayload(input)) {
    return baseDecision({
      ok: false,
      state: "candidate_blocked",
      reasonCode: "candidate_public_tenant_payload_blocked",
      evidenceLevel: "blocked",
      safeEvidence,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      blockedReasons: ["candidate_public_tenant_payload_blocked"],
    });
  }

  if (hasAnyForbiddenKey(input)) {
    return baseDecision({
      ok: false,
      state: "candidate_blocked",
      reasonCode: "candidate_prohibited_payload_field",
      evidenceLevel: "blocked",
      safeEvidence,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      blockedReasons: ["candidate_prohibited_payload_field"],
    });
  }

  if (!tenantId || !mappingId || !salesSourceId || !phoneNumberId) {
    return baseDecision({
      ok: false,
      state: "candidate_blocked",
      reasonCode: "candidate_missing_tenant_scope",
      evidenceLevel: "blocked",
      safeEvidence,
      ...(idempotencyKey ? { idempotencyKey } : {}),
      blockedReasons: ["candidate_missing_tenant_scope"],
    });
  }

  if (!providerMessageId) {
    return baseDecision({
      ok: false,
      state: "candidate_rejected",
      reasonCode: "candidate_missing_provider_message_id",
      evidenceLevel: "none",
      safeEvidence,
    });
  }

  if (input.isDuplicate === true) {
    return baseDecision({
      ok: true,
      state: "candidate_duplicate",
      reasonCode: "candidate_duplicate_provider_message",
      evidenceLevel: "blocked",
      idempotencyKey,
      safeEvidence,
      warnings: ["duplicate candidate message; no write allowed"],
    });
  }

  if (typeof input.amount === "number" && (!Number.isFinite(input.amount) || input.amount <= 0)) {
    return baseDecision({
      ok: false,
      state: "candidate_rejected",
      reasonCode: "candidate_invalid_amount",
      evidenceLevel: "none",
      idempotencyKey,
      safeEvidence,
    });
  }

  if (trimmed(input.currency) && currency !== "BRL") {
    return baseDecision({
      ok: false,
      state: "candidate_rejected",
      reasonCode: "candidate_currency_unsupported",
      evidenceLevel: "none",
      idempotencyKey,
      safeEvidence,
    });
  }

  if (input.parserStatus === "invalid") {
    return baseDecision({
      ok: false,
      state: "candidate_rejected",
      reasonCode: "candidate_parser_invalid",
      evidenceLevel: "none",
      idempotencyKey,
      safeEvidence,
    });
  }

  if (input.parserStatus === "ambiguous") {
    return baseDecision({
      ok: true,
      state: "candidate_review_required",
      reasonCode: "candidate_review_required_ambiguous_text",
      evidenceLevel: shortRef || trackingId || input.amount ? "structured" : "weak",
      idempotencyKey,
      safeEvidence,
    });
  }

  if (!shortRef && !trackingId) {
    return baseDecision({
      ok: true,
      state: "candidate_review_required",
      reasonCode: "candidate_tracking_missing",
      evidenceLevel: trimmed(input.messageText) ? "weak" : "none",
      idempotencyKey,
      safeEvidence,
      warnings: ["tracking ref missing; candidate is no-write only"],
    });
  }

  if (!(typeof input.amount === "number" && Number.isFinite(input.amount) && input.amount > 0)) {
    warnings.push("positive amount missing; candidate is no-write only");
    return baseDecision({
      ok: true,
      state: "candidate_review_required",
      reasonCode: trimmed(input.messageText)
        ? "candidate_free_text_unstructured"
        : "candidate_review_required_ambiguous_text",
      evidenceLevel: "weak",
      idempotencyKey,
      safeEvidence,
      warnings,
    });
  }

  if (input.parserStatus === "parsed" && input.parserAction && input.parserAction !== "sale") {
    return baseDecision({
      ok: true,
      state: "candidate_review_required",
      reasonCode: "candidate_review_required_ambiguous_text",
      evidenceLevel: "weak",
      idempotencyKey,
      safeEvidence,
    });
  }

  return baseDecision({
    ok: true,
    state: "candidate_created",
    reasonCode: "candidate_created_structured",
    evidenceLevel: "structured",
    idempotencyKey,
    safeEvidence,
  });
}
