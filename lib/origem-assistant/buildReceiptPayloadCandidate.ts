import { parseMerchantReply } from "./parseMerchantReply";

export type ReceiptPayloadCandidate = {
  tracking_id: string;
  revenue: number;
  currency: "BRL";
  external_order_id: string;
  notes?: string;
};

export type AssistantSummaryItemForReceipt = {
  index: number;
  shortRef: string;
  trackingId: string;
  adId: string | null;
  trackingLinkId: string | null;
  label: string;
  occurredAt: string;
};

export type BuildReceiptPayloadCandidateInput = {
  tenantId: string;
  summary: {
    status: "ready" | "empty";
    generatedAt: string;
    items: AssistantSummaryItemForReceipt[];
  };
  rawReply: string;
};

export type BuildReceiptPayloadCandidateResult =
  | {
      status: "would_call_receipt";
      action: "sale";
      matchedBy: "itemIndex" | "shortRef";
      matchedItem: AssistantSummaryItemForReceipt;
      parsedReply: ReturnType<typeof parseMerchantReply>;
      receiptPayload: ReceiptPayloadCandidate;
    }
  | {
      status: "no_order";
      action: "appointment" | "no_sale";
      matchedBy: "itemIndex" | "shortRef";
      matchedItem: AssistantSummaryItemForReceipt;
      parsedReply: ReturnType<typeof parseMerchantReply>;
      reason: "non_sale_action";
    }
  | {
      status: "reject_ambiguous" | "reject_invalid" | "reject_no_match" | "reject_empty_summary";
      parsedReply: ReturnType<typeof parseMerchantReply>;
      reason: string;
    };

function toDayString(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return "invalid-date";
  }
  return parsed.toISOString().slice(0, 10);
}

export function buildReceiptPayloadCandidate(
  input: BuildReceiptPayloadCandidateInput
): BuildReceiptPayloadCandidateResult {
  const parsedReply = parseMerchantReply(input.rawReply);

  if (input.summary.status === "empty" || input.summary.items.length === 0) {
    return {
      status: "reject_empty_summary",
      parsedReply,
      reason: "summary_empty",
    };
  }

  if (parsedReply.status === "invalid") {
    return {
      status: "reject_invalid",
      parsedReply,
      reason: parsedReply.reason ?? "invalid_reply",
    };
  }

  if (parsedReply.status === "ambiguous") {
    return {
      status: "reject_ambiguous",
      parsedReply,
      reason: parsedReply.reason ?? "ambiguous_reply",
    };
  }

  const indexMatch =
    typeof parsedReply.itemIndex === "number"
      ? input.summary.items.find((item) => item.index === parsedReply.itemIndex)
      : undefined;

  const shortRefMatch =
    typeof parsedReply.shortRef === "string"
      ? input.summary.items.find((item) => item.shortRef === parsedReply.shortRef)
      : undefined;

  const hasIndex = typeof parsedReply.itemIndex === "number";
  const hasShortRef = typeof parsedReply.shortRef === "string";

  if (hasIndex && hasShortRef && indexMatch && shortRefMatch && indexMatch.index !== shortRefMatch.index) {
    return {
      status: "reject_no_match",
      parsedReply,
      reason: "conflicting_match",
    };
  }

  if (!hasIndex && !hasShortRef) {
    return {
      status: "reject_no_match",
      parsedReply,
      reason: "missing_strong_match_keys",
    };
  }

  let matchedItem: AssistantSummaryItemForReceipt | undefined;
  let matchedBy: "itemIndex" | "shortRef" | undefined;

  if (indexMatch) {
    matchedItem = indexMatch;
    matchedBy = "itemIndex";
  } else if (shortRefMatch) {
    matchedItem = shortRefMatch;
    matchedBy = "shortRef";
  }

  if (!matchedItem || !matchedBy) {
    return {
      status: "reject_no_match",
      parsedReply,
      reason: "strong_match_not_found",
    };
  }

  if (parsedReply.action === "appointment" || parsedReply.action === "no_sale") {
    return {
      status: "no_order",
      action: parsedReply.action,
      matchedBy,
      matchedItem,
      parsedReply,
      reason: "non_sale_action",
    };
  }

  if (parsedReply.action !== "sale") {
    return {
      status: "reject_ambiguous",
      parsedReply,
      reason: "unsupported_action",
    };
  }

  if (typeof parsedReply.amount !== "number" || !Number.isFinite(parsedReply.amount)) {
    return {
      status: "reject_ambiguous",
      parsedReply,
      reason: "missing_sale_amount",
    };
  }

  if (parsedReply.amount <= 0) {
    return {
      status: "reject_invalid",
      parsedReply,
      reason: "invalid_sale_amount",
    };
  }

  const externalOrderId = parsedReply.externalOrderId
    ? `assistant:${input.tenantId}:${parsedReply.externalOrderId}`
    : `assistant:${input.tenantId}:${matchedItem.shortRef}:${toDayString(input.summary.generatedAt)}:${matchedItem.index}`;

  return {
    status: "would_call_receipt",
    action: "sale",
    matchedBy,
    matchedItem,
    parsedReply,
    receiptPayload: {
      tracking_id: matchedItem.shortRef,
      revenue: parsedReply.amount,
      currency: "BRL",
      external_order_id: externalOrderId,
      notes: "Origem Assistant Core",
    },
  };
}
