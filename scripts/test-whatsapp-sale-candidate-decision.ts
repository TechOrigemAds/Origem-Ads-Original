import { readFileSync } from "node:fs";
import {
  buildWhatsappSaleCandidateDecision,
  type BuildWhatsappSaleCandidateDecisionInput,
  type WhatsappSaleCandidateDecision,
} from "../lib/origem-assistant/buildWhatsappSaleCandidateDecision";

type Check = {
  name: string;
  run: () => string[];
};

const NO_WRITE_FLAGS = {
  saleConfirmed: false,
  canWriteOrder: false,
  canWriteAttribution: false,
  canEnterRadar: false,
  canAutoReceipt: false,
} as const;

function baseInput(): BuildWhatsappSaleCandidateDecisionInput {
  return {
    tenantId: "tenant-123",
    mappingId: "mapping-123",
    salesSourceId: "source-123",
    phoneNumberId: "phone-number-id-123",
    businessAccountId: "waba-123",
    providerMessageId: "wamid.provider.1",
    messageType: "text",
    messageText: "OA-7F3KM venda R$ 197",
    shortRef: "OA-7F3KM",
    amount: 197,
    currency: "BRL",
    parserStatus: "parsed",
    parserAction: "sale",
    parserReason: "structured_sale",
    payloadDigest: "sha256:payload",
    fromPhoneHash: "sha256:from-phone",
    receivedAt: "2026-06-27T12:00:00.000Z",
  };
}

function runDecision(
  overrides: Partial<BuildWhatsappSaleCandidateDecisionInput> = {}
): WhatsappSaleCandidateDecision {
  return buildWhatsappSaleCandidateDecision({
    ...baseInput(),
    ...overrides,
  });
}

function assertNoWriteFlags(decision: WhatsappSaleCandidateDecision): string[] {
  const failures: string[] = [];
  for (const [key, expected] of Object.entries(NO_WRITE_FLAGS)) {
    if (decision[key as keyof typeof NO_WRITE_FLAGS] !== expected) {
      failures.push(`${key} must be ${expected}`);
    }
  }
  return failures;
}

function expectState(
  decision: WhatsappSaleCandidateDecision,
  state: WhatsappSaleCandidateDecision["state"]
): string[] {
  return decision.state === state ? [] : [`expected state=${state}, got ${decision.state}`];
}

function assertSafeEvidencePolicy(decision: WhatsappSaleCandidateDecision): string[] {
  const serialized = JSON.stringify(decision.safeEvidence);
  const failures: string[] = [];
  const forbiddenFragments = [
    "rawPayload",
    "raw_payload",
    "payload\":{\"",
    "5511999999999",
    "access-token-secret",
    "app-secret-value",
    "verify-token-value",
    "cliente pagou sem codigo e sem valor confirmado",
  ];

  for (const fragment of forbiddenFragments) {
    if (serialized.includes(fragment)) {
      failures.push(`safeEvidence leaked forbidden fragment: ${fragment}`);
    }
  }

  return failures;
}

const checks: Check[] = [
  {
    name: "valid_structured_candidate_no_write",
    run: () => {
      const decision = runDecision();
      return [
        ...expectState(decision, "candidate_created"),
        ...(decision.evidenceLevel === "structured"
          ? []
          : [`expected evidenceLevel=structured, got ${decision.evidenceLevel}`]),
        ...assertNoWriteFlags(decision),
      ];
    },
  },
  {
    name: "duplicate_provider_message_no_write",
    run: () => {
      const decision = runDecision({ isDuplicate: true });
      return [...expectState(decision, "candidate_duplicate"), ...assertNoWriteFlags(decision)];
    },
  },
  {
    name: "missing_provider_message_rejected",
    run: () => {
      const decision = runDecision({ providerMessageId: null, messageId: null });
      return [
        ...expectState(decision, "candidate_rejected"),
        ...(decision.reasonCode === "candidate_missing_provider_message_id"
          ? []
          : [`unexpected reasonCode=${decision.reasonCode}`]),
        ...assertNoWriteFlags(decision),
      ];
    },
  },
  {
    name: "missing_tenant_or_mapping_blocked",
    run: () => {
      const missingTenant = runDecision({ tenantId: null });
      const missingMapping = runDecision({ mappingId: null });
      return [
        ...expectState(missingTenant, "candidate_blocked"),
        ...expectState(missingMapping, "candidate_blocked"),
        ...assertNoWriteFlags(missingTenant),
        ...assertNoWriteFlags(missingMapping),
      ];
    },
  },
  {
    name: "invalid_amount_rejected",
    run: () => {
      const zero = runDecision({ amount: 0 });
      const nan = runDecision({ amount: Number.NaN });
      return [
        ...expectState(zero, "candidate_rejected"),
        ...expectState(nan, "candidate_rejected"),
        ...assertNoWriteFlags(zero),
        ...assertNoWriteFlags(nan),
      ];
    },
  },
  {
    name: "unsupported_currency_rejected",
    run: () => {
      const decision = runDecision({ currency: "USD" });
      return [
        ...expectState(decision, "candidate_rejected"),
        ...(decision.reasonCode === "candidate_currency_unsupported"
          ? []
          : [`unexpected reasonCode=${decision.reasonCode}`]),
        ...assertNoWriteFlags(decision),
      ];
    },
  },
  {
    name: "free_text_false_positive_no_write",
    run: () => {
      const decision = runDecision({
        messageText: "cliente pagou sem codigo e sem valor confirmado",
        shortRef: null,
        trackingId: null,
        amount: null,
        parserStatus: "ambiguous",
        parserAction: "unknown",
      });
      return [
        ...(decision.state === "candidate_review_required" || decision.state === "candidate_rejected"
          ? []
          : [`expected review_required/rejected, got ${decision.state}`]),
        ...assertNoWriteFlags(decision),
      ];
    },
  },
  {
    name: "ambiguous_parser_review_required",
    run: () => {
      const decision = runDecision({ parserStatus: "ambiguous", parserAction: "unknown" });
      return [...expectState(decision, "candidate_review_required"), ...assertNoWriteFlags(decision)];
    },
  },
  {
    name: "tenant_public_payload_blocked",
    run: () => {
      const decision = runDecision({
        publicTenantId: "tenant-from-public-payload",
      });
      return [
        ...expectState(decision, "candidate_blocked"),
        ...(decision.reasonCode === "candidate_public_tenant_payload_blocked"
          ? []
          : [`unexpected reasonCode=${decision.reasonCode}`]),
        ...assertNoWriteFlags(decision),
      ];
    },
  },
  {
    name: "anti_radar_order_attribution_flags_always_false",
    run: () => {
      const decisions = [
        runDecision(),
        runDecision({ isDuplicate: true }),
        runDecision({ amount: -1 }),
        runDecision({ attemptedWriteTargets: ["order"] }),
        runDecision({ attemptedWriteTargets: ["attribution"] }),
        runDecision({ attemptedWriteTargets: ["radar"] }),
      ];
      return decisions.flatMap(assertNoWriteFlags);
    },
  },
  {
    name: "idempotency_key_is_tenant_mapping_provider_message",
    run: () => {
      const decision = runDecision({
        messageText: "mensagem integral que nao pode aparecer na chave",
      });
      const expected = "tenant-123:mapping-123:wamid.provider.1";
      const failures: string[] = [];

      if (decision.idempotencyKey !== expected) {
        failures.push(`expected idempotencyKey=${expected}, got ${decision.idempotencyKey}`);
      }
      if (decision.idempotencyKey?.includes("phone-number-id-123")) {
        failures.push("idempotencyKey must not include phoneNumberId");
      }
      if (decision.idempotencyKey?.includes("mensagem integral")) {
        failures.push("idempotencyKey must not include message text");
      }

      return failures;
    },
  },
  {
    name: "safe_evidence_pii_policy",
    run: () => {
      const decision = buildWhatsappSaleCandidateDecision({
        ...baseInput(),
        messageText: "cliente pagou sem codigo e sem valor confirmado",
        fromPhoneHash: "sha256:5511999999999",
        accessToken: "access-token-secret",
        appSecret: "app-secret-value",
        verifyToken: "verify-token-value",
        rawPayload: { phone: "5511999999999" },
      });

      return [
        ...expectState(decision, "candidate_blocked"),
        ...assertSafeEvidencePolicy(decision),
        ...assertNoWriteFlags(decision),
      ];
    },
  },
  {
    name: "helper_and_smoke_do_not_import_or_call_write_paths",
    run: () => {
      const helperSource = readFileSync(
        "lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts",
        "utf8"
      );
      const smokeSource = readFileSync(
        "scripts/test-whatsapp-sale-candidate-decision.ts",
        "utf8"
      );
      const combined = `${helperSource}\n${smokeSource}`;
      const forbiddenFragments = [
        "write" + "Receipt" + "Core(",
        "write" + "Canonical" + "Order(",
        "enqueue_" + "decision_job",
        "." + "insert(",
        "." + "upsert(",
        "." + "delete(",
        "/api/" + "receipt",
        "/api/" + "sale",
        "/api/" + "webhooks/sale",
        "lib/receipt/" + "write" + "Receipt" + "Core",
        "lib/orders/" + "write" + "Canonical" + "Order",
      ];

      return forbiddenFragments.some((fragment) => combined.includes(fragment))
        ? ["helper/smoke references a forbidden write path"]
        : [];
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
