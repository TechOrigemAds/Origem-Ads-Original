import type { WhatsappSaleCandidateDryRunInput } from "./buildWhatsappSaleCandidateDryRun";

export type WhatsappSaleCandidateDryRunTenantContextInput = {
  tenantId?: string;
  mappingId?: string;
  salesSourceId?: string;
  phoneNumberId?: string;
  businessAccountId?: string | null;
};

export type WhatsappSaleCandidateDryRunInboundMessageInput = {
  providerMessageId?: string;
  messageId?: string;
  messageType?: string;
  messageText?: string;
  payloadDigest?: string;
  fromPhoneHash?: string;
  receivedAt?: string;
};

export type WhatsappSaleCandidateDryRunParsedSignalInput = {
  parserStatus?: string;
  parserAction?: string;
  parserReason?: string;
  shortRef?: string;
  trackingId?: string;
  amount?: number;
  currency?: string;
};

export type WhatsappSaleCandidateDryRunPersistResultInput = {
  isDuplicate?: boolean;
};

export type WhatsappSaleCandidateDryRunSafetyInput = {
  prohibitedPayloadKeys?: string[];
};

export type BuildWhatsappSaleCandidateDryRunInputParams = {
  tenantContext: WhatsappSaleCandidateDryRunTenantContextInput;
  inboundMessage: WhatsappSaleCandidateDryRunInboundMessageInput;
  parsedSignal?: WhatsappSaleCandidateDryRunParsedSignalInput;
  persistResult?: WhatsappSaleCandidateDryRunPersistResultInput;
  safety?: WhatsappSaleCandidateDryRunSafetyInput;
};

export function buildWhatsappSaleCandidateDryRunInput(
  input: BuildWhatsappSaleCandidateDryRunInputParams
): WhatsappSaleCandidateDryRunInput {
  const safety: WhatsappSaleCandidateDryRunInput["safety"] = {
    ...(input.persistResult?.isDuplicate !== undefined
      ? { isDuplicate: input.persistResult.isDuplicate }
      : {}),
    ...(input.safety?.prohibitedPayloadKeys !== undefined
      ? { prohibitedPayloadKeys: input.safety.prohibitedPayloadKeys }
      : {}),
  };

  return {
    tenantContext: {
      tenantId: input.tenantContext.tenantId,
      mappingId: input.tenantContext.mappingId,
      salesSourceId: input.tenantContext.salesSourceId,
      phoneNumberId: input.tenantContext.phoneNumberId,
      businessAccountId: input.tenantContext.businessAccountId,
    },
    inboundMessage: {
      providerMessageId: input.inboundMessage.providerMessageId,
      messageId: input.inboundMessage.messageId,
      messageType: input.inboundMessage.messageType,
      messageText: input.inboundMessage.messageText,
      payloadDigest: input.inboundMessage.payloadDigest,
      fromPhoneHash: input.inboundMessage.fromPhoneHash,
      receivedAt: input.inboundMessage.receivedAt,
    },
    ...(input.parsedSignal !== undefined
      ? {
          parsedSignal: {
            parserStatus: input.parsedSignal.parserStatus,
            parserAction: input.parsedSignal.parserAction,
            parserReason: input.parsedSignal.parserReason,
            shortRef: input.parsedSignal.shortRef,
            trackingId: input.parsedSignal.trackingId,
            amount: input.parsedSignal.amount,
            currency: input.parsedSignal.currency,
          },
        }
      : {}),
    ...(Object.keys(safety).length > 0 ? { safety } : {}),
  };
}
