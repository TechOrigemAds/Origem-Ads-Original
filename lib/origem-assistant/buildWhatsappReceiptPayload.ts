export type BuildWhatsappReceiptPayloadInput = {
  tenantId: string;
  phoneNumberId: string;
  businessAccountId?: string | null;
  messageId: string;
  shortRef?: string | null;
  trackingId?: string | null;
  amount: number;
  currency?: string | null;
  messageText?: string | null;
  mode?: "production" | "smoke";
};

export type ReceiptPayload = {
  tracking_id: string;
  revenue: number;
  currency: "BRL";
  external_order_id: string;
  notes?: string;
};

export type BuildWhatsappReceiptPayloadSuccess = {
  ok: true;
  receiptPayload: ReceiptPayload;
  sourceEventId: string;
};

export type BuildWhatsappReceiptPayloadErrorCode =
  | "whatsapp_receipt_payload_tracking_missing"
  | "whatsapp_receipt_payload_invalid_amount"
  | "whatsapp_receipt_payload_currency_unsupported"
  | "whatsapp_receipt_payload_message_id_missing"
  | "whatsapp_receipt_payload_phone_number_id_missing"
  | "whatsapp_receipt_payload_tenant_id_missing";

export type BuildWhatsappReceiptPayloadFailure = {
  ok: false;
  code: BuildWhatsappReceiptPayloadErrorCode;
};

export type BuildWhatsappReceiptPayloadResult =
  | BuildWhatsappReceiptPayloadSuccess
  | BuildWhatsappReceiptPayloadFailure;

const SMOKE_PREFIX = "origem_smoke_whatsapp_receipt_" as const;
const MAX_NOTES_LENGTH = 500;

function isNonEmptyTrimmed(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value;
}

function buildExternalOrderId(params: {
  phoneNumberId: string;
  businessAccountId: string;
  messageId: string;
  trackingRef: string;
  mode: "production" | "smoke";
}): string {
  const base = `whatsapp:${params.phoneNumberId}:${params.businessAccountId}:${params.messageId}`;
  if (params.mode === "smoke") {
    return `${SMOKE_PREFIX}${base}:${params.trackingRef}`;
  }
  return base;
}

function sanitizeNotes(messageText: string): string {
  const trimmed = messageText.trim();
  if (trimmed.length <= MAX_NOTES_LENGTH) return trimmed;
  return trimmed.slice(0, MAX_NOTES_LENGTH);
}

export function buildWhatsappReceiptPayload(
  input: BuildWhatsappReceiptPayloadInput
): BuildWhatsappReceiptPayloadResult {
  if (!isNonEmptyTrimmed(input.tenantId)) {
    return { ok: false, code: "whatsapp_receipt_payload_tenant_id_missing" };
  }

  if (!isNonEmptyTrimmed(input.phoneNumberId)) {
    return { ok: false, code: "whatsapp_receipt_payload_phone_number_id_missing" };
  }

  if (!isNonEmptyTrimmed(input.messageId)) {
    return { ok: false, code: "whatsapp_receipt_payload_message_id_missing" };
  }

  const trackingRef = input.shortRef?.trim() || input.trackingId?.trim() || null;
  if (!trackingRef) {
    return { ok: false, code: "whatsapp_receipt_payload_tracking_missing" };
  }

  if (
    typeof input.amount !== "number" ||
    !Number.isFinite(input.amount) ||
    input.amount <= 0
  ) {
    return { ok: false, code: "whatsapp_receipt_payload_invalid_amount" };
  }

  const currency = input.currency?.trim().toUpperCase() ?? "BRL";
  if (currency !== "BRL") {
    return { ok: false, code: "whatsapp_receipt_payload_currency_unsupported" };
  }

  const mode = input.mode ?? "production";
  const businessAccountId = isNonEmptyTrimmed(input.businessAccountId)
    ? input.businessAccountId
    : "none";

  const externalOrderId = buildExternalOrderId({
    phoneNumberId: input.phoneNumberId,
    businessAccountId,
    messageId: input.messageId,
    trackingRef,
    mode,
  });

  const receiptPayload: ReceiptPayload = {
    tracking_id: trackingRef,
    revenue: input.amount,
    currency: "BRL",
    external_order_id: externalOrderId,
  };

  if (typeof input.messageText === "string" && input.messageText.trim().length > 0) {
    receiptPayload.notes = sanitizeNotes(input.messageText);
  }

  return {
    ok: true,
    receiptPayload,
    sourceEventId: externalOrderId,
  };
}
