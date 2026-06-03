export type WhatsappReceiptCandidateErrorCode =
  | "whatsapp_candidate_tenant_not_resolved"
  | "whatsapp_candidate_payload_unsupported"
  | "whatsapp_candidate_tracking_missing"
  | "whatsapp_candidate_invalid_amount"
  | "whatsapp_candidate_tracking_tenant_mismatch"
  | "whatsapp_candidate_receipt_payload_unclear"
  | "whatsapp_candidate_sale_not_confirmed"
  | "whatsapp_candidate_idempotency_required"
  | "whatsapp_candidate_write_blocked"
  | "whatsapp_candidate_server_error";

export type BuildWhatsappReceiptCandidateInput = {
  tenantId: string;
  mappingId: string;
  salesSourceId: string;
  phoneNumberId: string;
  businessAccountId?: string | null;
  trackingId?: string | null;
  shortRef?: string | null;
  amount?: number | null;
  currency?: string | null;
  customerRef?: string | null;
  messageId?: string | null;
  providerEventId?: string | null;
  messageText?: string | null;
  publicTenantId?: string | null;
  messageFrom?: string | null;
  displayPhoneNumber?: string | null;
};

export type WhatsappReceiptCandidate = {
  tenantId: string;
  mappingId: string;
  salesSourceId: string;
  phoneNumberId: string;
  businessAccountId?: string;
  trackingId?: string;
  shortRef?: string;
  amount?: number;
  currency: "BRL";
  customerRef?: string;
  // E4 still owns real write idempotency. This is only a candidate hint.
  externalOrderIdCandidate?: string;
  messageId?: string;
  providerEventId?: string;
  rawConfidence: "none" | "weak" | "structured";
  saleConfirmed: false;
};

export type BuildWhatsappReceiptCandidateSuccess = {
  ok: true;
  candidate: WhatsappReceiptCandidate;
};

export type BuildWhatsappReceiptCandidateFailure = {
  ok: false;
  code: WhatsappReceiptCandidateErrorCode;
};

export type BuildWhatsappReceiptCandidateResult =
  | BuildWhatsappReceiptCandidateSuccess
  | BuildWhatsappReceiptCandidateFailure;

const FREE_TEXT_ONLY_SIGNALS = new Set([
  "paguei",
  "feito",
  "mande o recibo",
  "manda o recibo",
  "manda recibo",
  "envia o recibo",
  "envia recibo",
  "ja paguei",
  "já paguei",
  "agora foi",
  "ja foi",
  "ok",
]);

function hasEdgeWhitespace(value: string): boolean {
  return value.trim() !== value;
}

function normalizeFreeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function validateRequiredId(
  value: string,
  missingCode: WhatsappReceiptCandidateErrorCode,
  invalidCode: WhatsappReceiptCandidateErrorCode
): BuildWhatsappReceiptCandidateFailure | { ok: true; value: string } {
  if (value.length === 0) {
    return { ok: false, code: missingCode };
  }

  if (hasEdgeWhitespace(value)) {
    return { ok: false, code: invalidCode };
  }

  return { ok: true, value };
}

function validateOptionalExactString(
  value: string | null | undefined
): BuildWhatsappReceiptCandidateFailure | string | undefined {
  if (value == null) return undefined;
  if (value.length === 0) return undefined;
  if (hasEdgeWhitespace(value)) {
    return { ok: false, code: "whatsapp_candidate_payload_unsupported" };
  }
  return value;
}

function deriveExternalOrderIdCandidate(params: {
  phoneNumberId: string;
  providerEventId?: string;
  messageId?: string;
}): string | undefined {
  if (params.providerEventId) {
    return `whatsapp:${params.phoneNumberId}:${params.providerEventId}`;
  }

  if (params.messageId) {
    return `whatsapp:${params.phoneNumberId}:${params.messageId}`;
  }

  return undefined;
}

export function buildWhatsappReceiptCandidate(
  input: BuildWhatsappReceiptCandidateInput
): BuildWhatsappReceiptCandidateResult {
  const tenantIdCheck = validateRequiredId(
    input.tenantId,
    "whatsapp_candidate_tenant_not_resolved",
    "whatsapp_candidate_tenant_not_resolved"
  );
  if (!tenantIdCheck.ok) return tenantIdCheck;

  const mappingIdCheck = validateRequiredId(
    input.mappingId,
    "whatsapp_candidate_payload_unsupported",
    "whatsapp_candidate_payload_unsupported"
  );
  if (!mappingIdCheck.ok) return mappingIdCheck;

  const salesSourceIdCheck = validateRequiredId(
    input.salesSourceId,
    "whatsapp_candidate_payload_unsupported",
    "whatsapp_candidate_payload_unsupported"
  );
  if (!salesSourceIdCheck.ok) return salesSourceIdCheck;

  const phoneNumberIdCheck = validateRequiredId(
    input.phoneNumberId,
    "whatsapp_candidate_payload_unsupported",
    "whatsapp_candidate_payload_unsupported"
  );
  if (!phoneNumberIdCheck.ok) return phoneNumberIdCheck;

  if (input.publicTenantId != null && input.publicTenantId.length > 0) {
    return { ok: false, code: "whatsapp_candidate_payload_unsupported" };
  }

  if (input.messageFrom != null && input.messageFrom.length > 0) {
    return { ok: false, code: "whatsapp_candidate_payload_unsupported" };
  }

  if (input.displayPhoneNumber != null && input.displayPhoneNumber.length > 0) {
    return { ok: false, code: "whatsapp_candidate_payload_unsupported" };
  }

  const businessAccountId = validateOptionalExactString(input.businessAccountId);
  if (typeof businessAccountId === "object" && businessAccountId && "ok" in businessAccountId) {
    return businessAccountId;
  }

  const trackingId = validateOptionalExactString(input.trackingId);
  if (typeof trackingId === "object" && trackingId && "ok" in trackingId) {
    return trackingId;
  }

  const shortRef = validateOptionalExactString(input.shortRef);
  if (typeof shortRef === "object" && shortRef && "ok" in shortRef) {
    return shortRef;
  }

  const customerRef = validateOptionalExactString(input.customerRef);
  if (typeof customerRef === "object" && customerRef && "ok" in customerRef) {
    return customerRef;
  }

  const messageId = validateOptionalExactString(input.messageId);
  if (typeof messageId === "object" && messageId && "ok" in messageId) {
    return messageId;
  }

  const providerEventId = validateOptionalExactString(input.providerEventId);
  if (typeof providerEventId === "object" && providerEventId && "ok" in providerEventId) {
    return providerEventId;
  }

  const messageText = validateOptionalExactString(input.messageText);
  if (typeof messageText === "object" && messageText && "ok" in messageText) {
    return messageText;
  }

  if (!trackingId && !shortRef) {
    return { ok: false, code: "whatsapp_candidate_tracking_missing" };
  }

  if (typeof input.amount !== "number" || !Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, code: "whatsapp_candidate_invalid_amount" };
  }

  if (input.currency != null) {
    if (input.currency.length === 0 || hasEdgeWhitespace(input.currency)) {
      return { ok: false, code: "whatsapp_candidate_payload_unsupported" };
    }

    if (input.currency.toUpperCase() !== "BRL") {
      return { ok: false, code: "whatsapp_candidate_receipt_payload_unclear" };
    }
  }

  if (messageText) {
    const normalizedText = normalizeFreeText(messageText);
    if (FREE_TEXT_ONLY_SIGNALS.has(normalizedText)) {
      return {
        ok: true,
        candidate: {
          tenantId: tenantIdCheck.value,
          mappingId: mappingIdCheck.value,
          salesSourceId: salesSourceIdCheck.value,
          phoneNumberId: phoneNumberIdCheck.value,
          ...(businessAccountId ? { businessAccountId } : {}),
          ...(trackingId ? { trackingId } : {}),
          ...(shortRef ? { shortRef } : {}),
          amount: input.amount,
          currency: "BRL",
          ...(customerRef ? { customerRef } : {}),
          ...(deriveExternalOrderIdCandidate({
            phoneNumberId: phoneNumberIdCheck.value,
            providerEventId,
            messageId,
          })
            ? {
                externalOrderIdCandidate: deriveExternalOrderIdCandidate({
                  phoneNumberId: phoneNumberIdCheck.value,
                  providerEventId,
                  messageId,
                }),
              }
            : {}),
          ...(messageId ? { messageId } : {}),
          ...(providerEventId ? { providerEventId } : {}),
          rawConfidence: "structured",
          saleConfirmed: false,
        },
      };
    }
  }

  return {
    ok: true,
    candidate: {
      tenantId: tenantIdCheck.value,
      mappingId: mappingIdCheck.value,
      salesSourceId: salesSourceIdCheck.value,
      phoneNumberId: phoneNumberIdCheck.value,
      ...(businessAccountId ? { businessAccountId } : {}),
      ...(trackingId ? { trackingId } : {}),
      ...(shortRef ? { shortRef } : {}),
      amount: input.amount,
      currency: "BRL",
      ...(customerRef ? { customerRef } : {}),
      ...(deriveExternalOrderIdCandidate({
        phoneNumberId: phoneNumberIdCheck.value,
        providerEventId,
        messageId,
      })
        ? {
            externalOrderIdCandidate: deriveExternalOrderIdCandidate({
              phoneNumberId: phoneNumberIdCheck.value,
              providerEventId,
              messageId,
            }),
          }
        : {}),
      ...(messageId ? { messageId } : {}),
      ...(providerEventId ? { providerEventId } : {}),
      rawConfidence: "structured",
      saleConfirmed: false,
    },
  };
}
