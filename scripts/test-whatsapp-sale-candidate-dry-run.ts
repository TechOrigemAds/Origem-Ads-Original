import {
  buildWhatsappSaleCandidateDryRun,
  type WhatsappSaleCandidateDryRunInput,
  type WhatsappSaleCandidateDryRunResult,
} from "../lib/origem-assistant/buildWhatsappSaleCandidateDryRun";

type Check = {
  name: string;
  run: () => string[];
};

const NO_WRITE_FLAGS = {
  acceptedForWrite: false,
  touchedPersistence: false,
  touchedOrder: false,
  touchedAttribution: false,
  touchedRadar: false,
  touchedReceiptCore: false,
} as const;

const DECISION_NO_WRITE_FLAGS = {
  saleConfirmed: false,
  canWriteOrder: false,
  canWriteAttribution: false,
  canEnterRadar: false,
  canAutoReceipt: false,
} as const;

function baseInput(): WhatsappSaleCandidateDryRunInput {
  return {
    tenantContext: {
      tenantId: "tenant-123",
      mappingId: "mapping-123",
      salesSourceId: "source-123",
      phoneNumberId: "phone-number-id-123",
      businessAccountId: "waba-123",
    },
    inboundMessage: {
      providerMessageId: "wamid.provider.1",
      messageId: "wamid.provider.1",
      messageType: "text",
      receivedAt: "2026-06-27T12:00:00.000Z",
      messageText: "OA-7F3KM venda R$ 197 pedido aprovado sem dados sensiveis extras",
      payloadDigest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      fromPhoneHash: "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    },
    parsedSignal: {
      parserStatus: "parsed",
      parserAction: "sale",
      parserReason: "structured_sale",
      shortRef: "OA-7F3KM",
      trackingId: "tracking-123",
      amount: 197,
      currency: "BRL",
    },
    safety: {
      isDuplicate: false,
    },
  };
}

function runDryRun(overrides: Partial<WhatsappSaleCandidateDryRunInput> = {}): WhatsappSaleCandidateDryRunResult {
  return buildWhatsappSaleCandidateDryRun({
    ...baseInput(),
    ...overrides,
    tenantContext: {
      ...baseInput().tenantContext,
      ...overrides.tenantContext,
    },
    inboundMessage: {
      ...baseInput().inboundMessage,
      ...overrides.inboundMessage,
    },
    parsedSignal: {
      ...baseInput().parsedSignal,
      ...overrides.parsedSignal,
    },
    safety: {
      ...baseInput().safety,
      ...overrides.safety,
    },
  });
}

function assertResultNoWrite(result: WhatsappSaleCandidateDryRunResult): string[] {
  const failures: string[] = [];

  for (const [key, expected] of Object.entries(NO_WRITE_FLAGS)) {
    if (result[key as keyof typeof NO_WRITE_FLAGS] !== expected) {
      failures.push(`${key} must be ${expected}`);
    }
  }

  for (const [key, expected] of Object.entries(DECISION_NO_WRITE_FLAGS)) {
    if (result.decision[key as keyof typeof DECISION_NO_WRITE_FLAGS] !== expected) {
      failures.push(`decision.${key} must be ${expected}`);
    }
  }

  return failures;
}

function expectState(
  result: WhatsappSaleCandidateDryRunResult,
  state: WhatsappSaleCandidateDryRunResult["decision"]["state"]
): string[] {
  return result.decision.state === state ? [] : [`expected state=${state}, got ${result.decision.state}`];
}

function expectStateOneOf(
  result: WhatsappSaleCandidateDryRunResult,
  states: Array<WhatsappSaleCandidateDryRunResult["decision"]["state"]>
): string[] {
  return states.includes(result.decision.state)
    ? []
    : [`expected state one of ${states.join(",")}, got ${result.decision.state}`];
}

const checks: Check[] = [
  {
    name: "dry_run_structured_message_candidate_created",
    run: () => {
      const result = runDryRun();
      return [
        ...(result.mode === "dry_run" ? [] : [`expected mode=dry_run, got ${result.mode}`]),
        ...expectState(result, "candidate_created"),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_duplicate_message_candidate_duplicate",
    run: () => {
      const result = runDryRun({ safety: { isDuplicate: true } });
      return [...expectState(result, "candidate_duplicate"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_missing_mapping_blocked_or_rejected",
    run: () => {
      const result = runDryRun({ tenantContext: { mappingId: undefined } });
      return [
        ...expectStateOneOf(result, ["candidate_blocked", "candidate_rejected"]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_missing_provider_message_rejected",
    run: () => {
      const result = runDryRun({
        inboundMessage: { providerMessageId: undefined, messageId: undefined },
      });
      return [...expectState(result, "candidate_rejected"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_invalid_amount_rejected",
    run: () => {
      const result = runDryRun({ parsedSignal: { amount: -1 } });
      return [...expectState(result, "candidate_rejected"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_unsupported_currency_rejected",
    run: () => {
      const result = runDryRun({ parsedSignal: { currency: "USD" } });
      return [
        ...expectStateOneOf(result, ["candidate_rejected", "candidate_blocked"]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_free_text_false_positive_no_write",
    run: () => {
      const result = runDryRun({
        inboundMessage: {
          messageText: "cliente falou que talvez volte depois sem codigo nem valor valido confirmado",
        },
        parsedSignal: {
          parserStatus: "ambiguous",
          parserAction: "unknown",
          parserReason: "unknown_action",
          shortRef: undefined,
          trackingId: undefined,
          amount: undefined,
        },
      });
      return [
        ...expectStateOneOf(result, ["candidate_review_required", "candidate_rejected"]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_public_tenant_payload_blocked",
    run: () => {
      const result = runDryRun({
        safety: {
          prohibitedPayloadKeys: ["tenant_id", "tenantId", "x-tenant-id"],
        },
      });
      return [...expectState(result, "candidate_blocked"), ...assertResultNoWrite(result)];
    },
  },
  {
    name: "dry_run_prohibited_keys_do_not_override_trusted_context",
    run: () => {
      const result = runDryRun({
        tenantContext: {
          tenantId: "trusted-tenant-123",
          mappingId: "trusted-mapping-123",
          salesSourceId: "trusted-source-123",
          phoneNumberId: "trusted-phone-123",
        },
        safety: {
          prohibitedPayloadKeys: ["tenantId"],
        },
      });

      return [
        ...expectState(result, "candidate_blocked"),
        ...(result.decision.safeEvidence.tenantId === "trusted-tenant-123"
          ? []
          : [`trusted tenantId was not preserved, got ${result.decision.safeEvidence.tenantId ?? "missing"}`]),
        ...(result.decision.safeEvidence.mappingId === "trusted-mapping-123"
          ? []
          : [`trusted mappingId was not preserved, got ${result.decision.safeEvidence.mappingId ?? "missing"}`]),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_no_pii_in_output",
    run: () => {
      const forbiddenConversation =
        "cliente 5511999999999 enviou token=access-token-secret secret=app-secret-value e conversa integral sensivel";
      const result = runDryRun({
        inboundMessage: {
          messageText: forbiddenConversation,
          fromPhoneHash: "sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
        },
      });
      const serialized = JSON.stringify(result);
      const forbiddenFragments = [
        "5511999999999",
        "access-token-secret",
        "app-secret-value",
        forbiddenConversation,
        "rawPayload",
        "raw_payload",
      ];

      return [
        ...forbiddenFragments.flatMap((fragment) =>
          serialized.includes(fragment) ? [`output leaked forbidden fragment: ${fragment}`] : []
        ),
        ...assertResultNoWrite(result),
      ];
    },
  },
  {
    name: "dry_run_boundary_flags_always_false",
    run: () => {
      const results = [
        runDryRun(),
        runDryRun({ safety: { isDuplicate: true } }),
        runDryRun({ tenantContext: { mappingId: undefined } }),
        runDryRun({ inboundMessage: { providerMessageId: undefined, messageId: undefined } }),
        runDryRun({ parsedSignal: { amount: 0 } }),
        runDryRun({ parsedSignal: { currency: "USD" } }),
        runDryRun({
          safety: {
            prohibitedPayloadKeys: ["tenant_id"],
          },
        }),
      ];

      return results.flatMap(assertResultNoWrite);
    },
  },
];

let passed = 0;
let failed = 0;
const blockers: string[] = [];

for (const check of checks) {
  const failures = check.run();

  if (failures.length === 0) {
    passed += 1;
    console.log(`PASS ${check.name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${check.name}`);
    for (const failure of failures) {
      console.error(`  - ${failure}`);
      blockers.push(`${check.name}: ${failure}`);
    }
  }
}

console.log(`TOTAL PASS ${passed}`);
console.log(`TOTAL FAIL ${failed}`);

if (blockers.length > 0) {
  console.error("BLOCKERS");
  for (const blocker of blockers) {
    console.error(`- ${blocker}`);
  }
  console.error("ESTADO FINAL FAIL");
  process.exit(1);
}

console.log("BLOCKERS none");
console.log("ESTADO FINAL PASS");
