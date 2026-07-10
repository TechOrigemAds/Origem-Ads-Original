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

type BoundarySource = {
  path: string;
  source: string;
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

function boundarySources(): BoundarySource[] {
  return [
    {
      path: "lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts",
      source: readFileSync("lib/origem-assistant/buildWhatsappSaleCandidateDecision.ts", "utf8"),
    },
    {
      path: "lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts",
      source: readFileSync("lib/origem-assistant/buildWhatsappSaleCandidateDryRun.ts", "utf8"),
    },
    {
      path: "lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts",
      source: readFileSync("lib/origem-assistant/buildWhatsappSaleCandidateDryRunInput.ts", "utf8"),
    },
    {
      path: "scripts/test-whatsapp-sale-candidate-decision.ts",
      source: readFileSync("scripts/test-whatsapp-sale-candidate-decision.ts", "utf8"),
    },
  ];
}

function withoutComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function withoutCommentsAndStrings(source: string): string {
  return withoutComments(source)
    .replace(/`(?:\\.|[^`])*`/g, "\"\"")
    .replace(/"(?:\\.|[^"])*"/g, "\"\"")
    .replace(/'(?:\\.|[^'])*'/g, "\"\"");
}

function joinedPattern(parts: string[], flags?: string): RegExp {
  return new RegExp(parts.join(""), flags);
}

function assertNoPattern(
  name: string,
  sources: BoundarySource[],
  pattern: RegExp,
  transform: (source: string) => string = withoutComments
): string[] {
  return sources.flatMap((source) =>
    pattern.test(transform(source.source)) ? [`${name} matched ${source.path}`] : []
  );
}

function assertNoSourceLine(
  name: string,
  sources: BoundarySource[],
  match: (line: string) => boolean,
  allow: (line: string) => boolean = () => false
): string[] {
  const failures: string[] = [];
  for (const source of sources) {
    const lines = withoutComments(source.source).split(/\r?\n/);
    lines.forEach((line, index) => {
      if (match(line) && !allow(line)) {
        failures.push(`${name} matched ${source.path}:${index + 1}`);
      }
    });
  }
  return failures;
}

const BOUNDARY_SOURCES = boundarySources();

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
    name: "no_receipt_core_import",
    run: () => {
      const importPattern = joinedPattern([
        "import[\\s\\S]{0,120}(?:",
        "write",
        "Receipt",
        "Core",
        "|lib\\/receipt\\/",
        "write",
        "Receipt",
        "Core",
        ")",
      ]);
      const callPattern = joinedPattern(["\\b", "write", "Receipt", "Core", "\\s*\\("]);
      return [
        ...assertNoPattern("receipt core import", BOUNDARY_SOURCES, importPattern),
        ...assertNoPattern("receipt core call", BOUNDARY_SOURCES, callPattern, withoutCommentsAndStrings),
      ];
    },
  },
  {
    name: "no_order_core_import",
    run: () => {
      const importPattern = joinedPattern([
        "import[\\s\\S]{0,120}(?:",
        "write",
        "Canonical",
        "Order",
        "|lib\\/orders\\/",
        "write",
        "Canonical",
        "Order",
        ")",
      ]);
      const callPattern = joinedPattern(["\\b", "write", "Canonical", "Order", "\\s*\\("]);
      return [
        ...assertNoPattern("order core import", BOUNDARY_SOURCES, importPattern),
        ...assertNoPattern("order core call", BOUNDARY_SOURCES, callPattern, withoutCommentsAndStrings),
      ];
    },
  },
  {
    name: "no_enqueue_decision_job",
    run: () =>
      assertNoPattern(
        "enqueue decision job",
        BOUNDARY_SOURCES,
        joinedPattern(["\\.rpc\\s*\\(\\s*[\"']enqueue_", "decision_job[\"']"])
      ),
  },
  {
    name: "no_radar_dependency",
    run: () =>
      assertNoPattern(
        "radar dependency",
        BOUNDARY_SOURCES,
        joinedPattern(["(?:from\\s*\\(\\s*[\"']ad_profit_", "radar[\"']|\\/api\\/radar|canEnterRadar\\s*:\\s*true)"])
      ),
  },
  {
    name: "no_attribution_dependency",
    run: () =>
      assertNoPattern(
        "attribution dependency",
        BOUNDARY_SOURCES,
        joinedPattern(["(?:from\\s*\\(\\s*[\"']attribution_", "results[\"']|canWriteAttribution\\s*:\\s*true)"])
      ),
  },
  {
    name: "no_supabase_client",
    run: () =>
      assertNoPattern(
        "supabase client",
        BOUNDARY_SOURCES,
        joinedPattern(["(?:from\\s+[\"']@supabase\\/supabase-js[\"']|\\bcreate", "Client\\s*\\(|\\bget", "Supabase\\s*\\()"])
      ),
  },
  {
    name: "no_supabase_writes",
    run: () =>
      assertNoSourceLine(
        "supabase write",
        BOUNDARY_SOURCES,
        (line) => /\.(?:insert|update|delete|upsert)\s*\(/.test(line) || /\b(?:insert|update|delete|upsert)\s*\(/.test(line),
        (line) => /createHash\([^)]*\)\.update\(/.test(line)
      ),
  },
  {
    name: "no_external_fetch",
    run: () =>
      assertNoPattern(
        "external fetch",
        BOUNDARY_SOURCES,
        joinedPattern(["\\b", "fetch", "\\s*\\("]),
        withoutCommentsAndStrings
      ),
  },
  {
    name: "no_api_sale_or_receipt_call",
    run: () =>
      assertNoPattern(
        "api sale or receipt call",
        BOUNDARY_SOURCES,
        joinedPattern(["\\/api\\/(?:", "receipt", "|sale|webhooks\\/sale)"])
      ),
  },
  {
    name: "no_forbidden_true_flags",
    run: () =>
      assertNoPattern(
        "forbidden true flag",
        BOUNDARY_SOURCES,
        /(?:saleConfirmed|canWriteOrder|canWriteAttribution|canEnterRadar|canAutoReceipt|acceptedForWrite|touchedPersistence|touchedOrder|touchedAttribution|touchedRadar|touchedReceiptCore)\s*:\s*true/,
        withoutCommentsAndStrings
      ),
  },
  {
    name: "helper_still_exports_decision_function",
    run: () => {
      const helper = BOUNDARY_SOURCES.find((source) =>
        source.path.endsWith("buildWhatsappSaleCandidateDecision.ts")
      );
      return helper?.source.includes("export function buildWhatsappSaleCandidateDecision(")
        ? []
        : ["buildWhatsappSaleCandidateDecision export not found"];
    },
  },
  {
    name: "decision_smoke_still_passes",
    run: () => {
      const decision = runDecision();
      return [
        ...expectState(decision, "candidate_created"),
        ...assertNoWriteFlags(decision),
      ];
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
