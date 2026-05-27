import { parseMerchantReply } from "../lib/origem-assistant/parseMerchantReply";
import { buildReceiptPayloadCandidate } from "../lib/origem-assistant/buildReceiptPayloadCandidate";

const tenantId = "tenant-test";

const summaryMock = {
  status: "ready" as const,
  generatedAt: "2026-05-27T00:00:00.000Z",
  items: [
    {
      index: 1,
      shortRef: "OA-7F3KM",
      trackingId: "11111111-1111-4111-8111-111111111111",
      adId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      trackingLinkId: null,
      label: "Anúncio mock 1",
      occurredAt: "2026-05-27T00:00:00.000Z",
    },
    {
      index: 2,
      shortRef: "OA-ABCDE",
      trackingId: "22222222-2222-4222-8222-222222222222",
      adId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      trackingLinkId: null,
      label: "Anúncio mock 2",
      occurredAt: "2026-05-27T00:01:00.000Z",
    },
  ],
};

type Case = {
  name: string;
  reply: string;
  summaryOverride?: {
    status: "ready" | "empty";
    generatedAt: string;
    items: typeof summaryMock.items;
  };
  verify: (result: ReturnType<typeof buildReceiptPayloadCandidate>) => string[];
};

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function checkNoForbiddenPayloadKeys(result: ReturnType<typeof buildReceiptPayloadCandidate>): string[] {
  const errors: string[] = [];
  if (result.status !== "would_call_receipt") return errors;
  const payload = result.receiptPayload as Record<string, unknown>;
  if (hasOwn(payload, "tenant_id")) errors.push("payload contains forbidden key tenant_id");
  if (hasOwn(payload, "trackingId")) errors.push("payload contains forbidden key trackingId");
  if (hasOwn(payload, "trackingLinkId")) errors.push("payload contains forbidden key trackingLinkId");
  return errors;
}

const cases: Case[] = [
  {
    name: "sale_by_index",
    reply: "1 venda 1200",
    verify: (result) => {
      const errors: string[] = [];
      if (result.status !== "would_call_receipt") errors.push("status must be would_call_receipt");
      if (result.status === "would_call_receipt") {
        if (result.receiptPayload.tracking_id !== "OA-7F3KM") errors.push("tracking_id mismatch");
        if (result.receiptPayload.revenue !== 1200) errors.push("revenue mismatch");
        if (result.receiptPayload.currency !== "BRL") errors.push("currency mismatch");
        if (result.receiptPayload.external_order_id !== "assistant:tenant-test:OA-7F3KM:2026-05-27:1") {
          errors.push("external_order_id mismatch");
        }
      }
      return errors.concat(checkNoForbiddenPayloadKeys(result));
    },
  },
  {
    name: "sale_by_short_ref",
    reply: "OA-7F3KM venda 1200",
    verify: (result) => {
      const errors: string[] = [];
      if (result.status !== "would_call_receipt") errors.push("status must be would_call_receipt");
      if (result.status === "would_call_receipt") {
        if (result.matchedBy !== "shortRef") errors.push("matchedBy must be shortRef");
        if (result.receiptPayload.tracking_id !== "OA-7F3KM") errors.push("tracking_id mismatch");
      }
      return errors.concat(checkNoForbiddenPayloadKeys(result));
    },
  },
  {
    name: "sale_with_external_order",
    reply: "1 venda 1200 pedido 8891",
    verify: (result) => {
      const errors: string[] = [];
      if (result.status !== "would_call_receipt") errors.push("status must be would_call_receipt");
      if (result.status === "would_call_receipt") {
        if (result.receiptPayload.external_order_id !== "assistant:tenant-test:8891") {
          errors.push("external_order_id mismatch");
        }
      }
      return errors.concat(checkNoForbiddenPayloadKeys(result));
    },
  },
  {
    name: "index_not_found",
    reply: "999 venda 1200",
    verify: (result) => (result.status === "reject_no_match" ? [] : ["status must be reject_no_match"]),
  },
  {
    name: "missing_amount",
    reply: "1 venda",
    verify: (result) => (result.status === "reject_ambiguous" ? [] : ["status must be reject_ambiguous"]),
  },
  {
    name: "appointment",
    reply: "1 agendou",
    verify: (result) => {
      const errors: string[] = [];
      if (result.status !== "no_order") errors.push("status must be no_order");
      if (result.status === "no_order" && result.action !== "appointment") errors.push("action must be appointment");
      if (hasOwn(result as object, "receiptPayload")) errors.push("no_order must not have receiptPayload");
      return errors;
    },
  },
  {
    name: "no_sale",
    reply: "1 não",
    verify: (result) => {
      const errors: string[] = [];
      if (result.status !== "no_order") errors.push("status must be no_order");
      if (result.status === "no_order" && result.action !== "no_sale") errors.push("action must be no_sale");
      if (hasOwn(result as object, "receiptPayload")) errors.push("no_order must not have receiptPayload");
      return errors;
    },
  },
  {
    name: "invalid_short_ref_shape",
    reply: "OA-7F3K venda 1200",
    verify: (result) =>
      result.status === "reject_ambiguous" || result.status === "reject_invalid"
        ? []
        : ["status must be reject_ambiguous or reject_invalid"],
  },
  {
    name: "order_without_amount",
    reply: "1 venda pedido 8891",
    verify: (result) => (result.status === "reject_ambiguous" ? [] : ["status must be reject_ambiguous"]),
  },
  {
    name: "no_match_without_index_or_short_ref",
    reply: "venda 1200",
    verify: (result) => (result.status === "reject_no_match" ? [] : ["status must be reject_no_match"]),
  },
  {
    name: "conflicting_match",
    reply: "1 OA-ABCDE venda 1200",
    verify: (result) => {
      const parsed = parseMerchantReply("1 OA-ABCDE venda 1200");
      if (parsed.itemIndex !== undefined && parsed.shortRef !== undefined) {
        return result.status === "reject_no_match" ? [] : ["status must be reject_no_match when parser supports both keys"];
      }
      return [];
    },
  },
  {
    name: "empty_summary",
    reply: "1 venda 1200",
    summaryOverride: {
      status: "empty",
      generatedAt: "2026-05-27T00:00:00.000Z",
      items: [],
    },
    verify: (result) => (result.status === "reject_empty_summary" ? [] : ["status must be reject_empty_summary"]),
  },
];

let passCount = 0;
let failCount = 0;

for (const testCase of cases) {
  const summary = testCase.summaryOverride ?? summaryMock;
  const result = buildReceiptPayloadCandidate({
    tenantId,
    summary,
    rawReply: testCase.reply,
  });

  const errors = testCase.verify(result);
  if (errors.length === 0) {
    passCount += 1;
    console.log(`PASS ${testCase.name}`);
  } else {
    failCount += 1;
    console.error(`FAIL ${testCase.name}`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    console.error(`  result=${JSON.stringify(result)}`);
  }
}

const parserSupportsConflictingKeys = (() => {
  const parsed = parseMerchantReply("1 OA-ABCDE venda 1200");
  return parsed.itemIndex !== undefined && parsed.shortRef !== undefined;
})();

if (parserSupportsConflictingKeys) {
  console.log("INFO conflicting_match applicable: parser supports itemIndex + shortRef together");
} else {
  console.log("INFO conflicting_match not_applicable: parser does not emit itemIndex + shortRef together");
}

if (failCount > 0) {
  console.error(`SUMMARY FAIL ${failCount}/${cases.length} failed, ${passCount}/${cases.length} passed`);
  process.exit(1);
}

console.log(`SUMMARY PASS ${passCount}/${cases.length} passed`);
