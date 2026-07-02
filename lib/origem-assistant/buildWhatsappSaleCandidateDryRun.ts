import {
  buildWhatsappSaleCandidateDecision,
  type WhatsappSaleCandidateDecision,
  type WhatsappSaleCandidateReasonCode,
  type WhatsappSaleCandidateParserStatus,
} from "./buildWhatsappSaleCandidateDecision";

export type WhatsappSaleCandidateDryRunInput = {
  tenantContext: {
    tenantId?: string;
    mappingId?: string;
    salesSourceId?: string;
    phoneNumberId?: string;
    businessAccountId?: string | null;
  };
  inboundMessage: {
    providerMessageId?: string;
    messageId?: string;
    messageType?: string;
    receivedAt?: string;
    messageText?: string;
    payloadDigest?: string;
    fromPhoneHash?: string;
  };
  parsedSignal?: {
    parserStatus?: string;
    parserAction?: string;
    parserReason?: string;
    shortRef?: string;
    trackingId?: string;
    amount?: number;
    currency?: string;
  };
  safety?: {
    isDuplicate?: boolean;
    prohibitedPayloadKeys?: string[];
  };
};

export type WhatsappSaleCandidateDryRunResult = {
  ok: boolean;
  mode: "dry_run";
  decision: WhatsappSaleCandidateDecision;
  acceptedForWrite: false;
  touchedPersistence: false;
  touchedOrder: false;
  touchedAttribution: false;
  touchedRadar: false;
  touchedReceiptCore: false;
  warnings: string[];
};

const PUBLIC_TENANT_KEYS = new Set(["tenant_id", "tenantId", "x-tenant-id"]);
const SAFE_PARSER_STATUSES = new Set(["parsed", "ambiguous", "invalid"]);

function safeParserStatus(value: string | undefined): WhatsappSaleCandidateParserStatus | undefined {
  return value && SAFE_PARSER_STATUSES.has(value)
    ? (value as WhatsappSaleCandidateParserStatus)
    : undefined;
}

function sanitizeMessageText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value
    .replace(/\b\d{10,15}\b/g, "[redacted_phone]")
    .replace(/\b(?:access|verify|app)?_?token[:=]\S+/gi, "[redacted_secret]")
    .replace(/\bsecret[:=]\S+/gi, "[redacted_secret]");
}

function buildWarnings(input: WhatsappSaleCandidateDryRunInput): string[] {
  const warnings: string[] = [];
  const prohibitedKeys = input.safety?.prohibitedPayloadKeys ?? [];

  if (prohibitedKeys.length > 0) {
    warnings.push("prohibited payload keys detected; candidate remains blocked/no-write");
  }
  if (!input.inboundMessage.providerMessageId && !input.inboundMessage.messageId) {
    warnings.push("provider message id missing; candidate cannot be idempotent");
  }
  if (!input.tenantContext.mappingId) {
    warnings.push("mapping context missing; tenant scope is incomplete");
  }

  return warnings;
}

function blockedDecisionFromProhibitedKeys(params: {
  decision: WhatsappSaleCandidateDecision;
  prohibitedKeys: string[];
}): WhatsappSaleCandidateDecision {
  const reasonCode: WhatsappSaleCandidateReasonCode = params.prohibitedKeys.some((key) =>
    PUBLIC_TENANT_KEYS.has(key)
  )
    ? "candidate_public_tenant_payload_blocked"
    : "candidate_prohibited_payload_field";

  return {
    ...params.decision,
    ok: false,
    state: "candidate_blocked",
    reasonCode,
    evidenceLevel: "blocked",
    saleConfirmed: false,
    canWriteOrder: false,
    canWriteAttribution: false,
    canEnterRadar: false,
    canAutoReceipt: false,
    blockedReasons: [reasonCode],
  };
}

export function buildWhatsappSaleCandidateDryRun(
  input: WhatsappSaleCandidateDryRunInput
): WhatsappSaleCandidateDryRunResult {
  const prohibitedKeys = input.safety?.prohibitedPayloadKeys ?? [];
  const decisionInput: Record<string, unknown> = {
    tenantId: input.tenantContext.tenantId,
    mappingId: input.tenantContext.mappingId,
    salesSourceId: input.tenantContext.salesSourceId,
    phoneNumberId: input.tenantContext.phoneNumberId,
    businessAccountId: input.tenantContext.businessAccountId,
    providerMessageId: input.inboundMessage.providerMessageId,
    messageId: input.inboundMessage.messageId,
    messageType: input.inboundMessage.messageType,
    messageText: sanitizeMessageText(input.inboundMessage.messageText),
    payloadDigest: input.inboundMessage.payloadDigest,
    fromPhoneHash: input.inboundMessage.fromPhoneHash,
    receivedAt: input.inboundMessage.receivedAt,
    parserStatus: safeParserStatus(input.parsedSignal?.parserStatus),
    parserAction: input.parsedSignal?.parserAction,
    parserReason: input.parsedSignal?.parserReason,
    shortRef: input.parsedSignal?.shortRef,
    trackingId: input.parsedSignal?.trackingId,
    amount: input.parsedSignal?.amount,
    currency: input.parsedSignal?.currency,
    isDuplicate: input.safety?.isDuplicate,
    prohibitedPayloadKeys: prohibitedKeys,
  };

  const baseDecision = buildWhatsappSaleCandidateDecision(decisionInput);
  const decision =
    prohibitedKeys.length > 0
      ? blockedDecisionFromProhibitedKeys({ decision: baseDecision, prohibitedKeys })
      : baseDecision;

  return {
    ok: decision.ok,
    mode: "dry_run",
    decision,
    acceptedForWrite: false,
    touchedPersistence: false,
    touchedOrder: false,
    touchedAttribution: false,
    touchedRadar: false,
    touchedReceiptCore: false,
    warnings: [...buildWarnings(input), ...(decision.warnings ?? [])],
  };
}
