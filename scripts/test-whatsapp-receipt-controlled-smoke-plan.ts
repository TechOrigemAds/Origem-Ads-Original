import { readFileSync } from "node:fs";
import {
  CONTROLLED_SMOKE_REQUIRED_PREFIX,
  buildControlledReceiptSmokePlanFromCliArgs,
  createControlledReceiptSmokePlan,
  type ControlledSmokePlanInput,
  type ControlledSmokePlanOutput,
} from "./run-whatsapp-receipt-controlled-smoke";

type TestCase = {
  name: string;
  run: () => void;
};

const failures: string[] = [];

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

function validInput(overrides: Partial<ControlledSmokePlanInput> = {}): ControlledSmokePlanInput {
  return {
    environment: "local",
    tenantId: "tenant-test-123456",
    phoneNumberId: "phone-number-123456",
    businessAccountId: "business-account-123456",
    salesSourceId: "sales-source-123456",
    mappingId: "mapping-123456",
    trackingId: "tracking-123456",
    messageId: "message-123456",
    amount: 123.45,
    currency: "BRL",
    externalOrderIdPrefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    expectedProvider: "whatsapp_assistant",
    expectedKillSwitchState: "off",
    ...overrides,
  };
}

function okPlan(overrides: Partial<ControlledSmokePlanInput> = {}): ControlledSmokePlanOutput {
  const plan = createControlledReceiptSmokePlan(validInput(overrides));
  assert(plan.ok, `expected ok plan, got ${plan.reasonCode}`);
  return plan;
}

function blocked(
  overrides: Partial<ControlledSmokePlanInput>,
  expectedCode: ControlledSmokePlanOutput["reasonCode"]
): void {
  const plan = createControlledReceiptSmokePlan(validInput(overrides));
  assert(!plan.ok, "expected blocked plan");
  assert(plan.blocked, "expected blocked=true");
  assert(plan.blockCode === expectedCode, `expected ${expectedCode}, got ${plan.blockCode}`);
  assert(plan.writePathAuthorized === false, "blocked plan must not authorize write path");
  assert(plan.receiptCallPlanned === false, "blocked plan must not plan receipt call");
  assert(plan.supabasePlanned === false, "blocked plan must not plan database access");
}

function assertForbiddenCliArg(arg: string): void {
  const plan = buildControlledReceiptSmokePlanFromCliArgs([arg, "danger"]);
  assert(!plan.ok, `${arg} should block`);
  assert(
    plan.blockCode === "whatsapp_controlled_smoke_forbidden_parameter",
    `${arg} should return forbidden parameter`
  );
  assert(plan.writePathAuthorized === false, `${arg} must not authorize write path`);
}

function assertNoRawSecretHints(plan: ControlledSmokePlanOutput): void {
  const text = JSON.stringify(plan);
  for (const forbidden of [
    "bearer-secret-value",
    "service-role-secret-value",
    "raw-env-value",
    "customer-secret-value",
  ]) {
    assert(!text.includes(forbidden), `output leaked ${forbidden}`);
  }
}

function assertSourceHasNoDangerousTokens(): void {
  const scriptSource = readFileSync("scripts/run-whatsapp-receipt-controlled-smoke.ts", "utf8");
  const testSource = readFileSync("scripts/test-whatsapp-receipt-controlled-smoke-plan.ts", "utf8");
  const combined = `${scriptSource}\n${testSource}`;
  const forbiddenFragments = [
    "fe" + "tch(",
    "create" + "Client",
    "@supabase/" + "supabase-js",
    "/api/" + "receipt",
    "/api/" + "sale",
    "webhooks/" + "sale",
    "insert" + "(",
    "upsert" + "(",
    ".update" + "(",
    ".delete" + "(",
    "write" + "Canonical" + "Order",
    "tracking_" + "events",
    "or" + "ders",
    "conversation_" + "events",
    "enqueue_" + "decision_job",
  ];

  for (const fragment of forbiddenFragments) {
    assert(!combined.includes(fragment), `source contains forbidden fragment ${fragment}`);
  }
}

const tests: TestCase[] = [
  {
    name: "default mode is plan-only",
    run: () => {
      const plan = okPlan();
      assert(plan.mode === "plan-only", "mode should default to plan-only");
    },
  },
  {
    name: "valid plan-only returns ok",
    run: () => {
      const plan = okPlan();
      assert(plan.ok === true, "valid plan should be ok");
      assert(plan.blocked === false, "valid plan should not be blocked");
      assert(plan.writePathAuthorized === false, "plan-only must never authorize write path");
    },
  },
  {
    name: "deterministic key with message id and tracking id",
    run: () => {
      const plan = okPlan();
      assert(
        plan.externalOrderId ===
          "origem_smoke_whatsapp_receipt_whatsapp:phone-number-123456:business-account-123456:message-123456:tracking-123456",
        "external id mismatch"
      );
    },
  },
  {
    name: "deterministic key with provider event id and short ref",
    run: () => {
      const plan = okPlan({
        trackingId: undefined,
        shortRef: "OA-7F3KM",
        messageId: undefined,
        providerEventId: "provider-event-123456",
        businessAccountId: "none",
      });
      assert(
        plan.externalOrderId ===
          "origem_smoke_whatsapp_receipt_whatsapp:phone-number-123456:none:provider-event-123456:OA-7F3KM",
        "fallback external id mismatch"
      );
      assert(plan.shortRefMasked !== "OA-7F3KM", "short ref should be masked");
      assert(plan.providerEventIdMasked !== "provider-event-123456", "provider event id should be masked");
    },
  },
  {
    name: "same input generates same key",
    run: () => {
      const first = okPlan().externalOrderId;
      const second = okPlan().externalOrderId;
      assert(first === second, "same input should generate same key");
    },
  },
  {
    name: "key has no uuid or timestamp shape",
    run: () => {
      const key = okPlan().externalOrderId ?? "";
      assert(!/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(key), "key should not contain uuid");
      assert(!/\d{4}-\d{2}-\d{2}T/.test(key), "key should not contain iso timestamp");
    },
  },
  {
    name: "production blocks",
    run: () => blocked({ environment: "production" }, "whatsapp_controlled_smoke_environment_blocked"),
  },
  {
    name: "missing environment blocks",
    run: () => blocked({ environment: undefined }, "whatsapp_controlled_smoke_environment_missing"),
  },
  {
    name: "execute-controlled blocks",
    run: () => blocked({ mode: "execute-controlled" }, "whatsapp_controlled_smoke_mode_blocked"),
  },
  {
    name: "dry-run-local blocks in this stage",
    run: () => blocked({ mode: "dry-run-local" }, "whatsapp_controlled_smoke_mode_blocked"),
  },
  {
    name: "missing tenant id blocks",
    run: () => blocked({ tenantId: undefined }, "whatsapp_controlled_smoke_required_field_missing"),
  },
  {
    name: "missing phone number blocks",
    run: () => blocked({ phoneNumberId: undefined }, "whatsapp_controlled_smoke_required_field_missing"),
  },
  {
    name: "missing sales source blocks",
    run: () => blocked({ salesSourceId: undefined }, "whatsapp_controlled_smoke_required_field_missing"),
  },
  {
    name: "missing mapping blocks",
    run: () => blocked({ mappingId: undefined }, "whatsapp_controlled_smoke_required_field_missing"),
  },
  {
    name: "missing tracking and short ref blocks",
    run: () => blocked({ trackingId: undefined, shortRef: undefined }, "whatsapp_controlled_smoke_tracking_missing"),
  },
  {
    name: "missing message and provider event blocks",
    run: () => blocked({ messageId: undefined, providerEventId: undefined }, "whatsapp_controlled_smoke_event_id_missing"),
  },
  {
    name: "amount missing zero negative and nan block",
    run: () => {
      blocked({ amount: undefined }, "whatsapp_controlled_smoke_invalid_amount");
      blocked({ amount: 0 }, "whatsapp_controlled_smoke_invalid_amount");
      blocked({ amount: -1 }, "whatsapp_controlled_smoke_invalid_amount");
      blocked({ amount: "NaN" }, "whatsapp_controlled_smoke_invalid_amount");
    },
  },
  {
    name: "currency other than BRL blocks",
    run: () => blocked({ currency: "USD" }, "whatsapp_controlled_smoke_currency_unsupported"),
  },
  {
    name: "wrong prefix blocks",
    run: () => blocked({ externalOrderIdPrefix: "wrong_" }, "whatsapp_controlled_smoke_prefix_invalid"),
  },
  {
    name: "wrong provider blocks",
    run: () => blocked({ expectedProvider: "other" }, "whatsapp_controlled_smoke_provider_invalid"),
  },
  {
    name: "invalid kill switch state blocks",
    run: () => blocked({ expectedKillSwitchState: "maybe" }, "whatsapp_controlled_smoke_kill_switch_state_invalid"),
  },
  {
    name: "edge whitespace blocks",
    run: () => blocked({ tenantId: " tenant-test-123456" }, "whatsapp_controlled_smoke_edge_whitespace"),
  },
  {
    name: "public tenant parameter blocks",
    run: () => assertForbiddenCliArg("--public-tenant-id"),
  },
  {
    name: "message-from parameter blocks",
    run: () => assertForbiddenCliArg("--message-from"),
  },
  {
    name: "display phone parameter blocks",
    run: () => assertForbiddenCliArg("--display-phone-number"),
  },
  {
    name: "allow-write parameter blocks",
    run: () => assertForbiddenCliArg("--allow-write"),
  },
  {
    name: "output masks ids",
    run: () => {
      const plan = okPlan();
      assert(plan.tenantIdMasked !== "tenant-test-123456", "tenant id should be masked");
      assert(plan.phoneNumberIdMasked !== "phone-number-123456", "phone number id should be masked");
      assert(plan.salesSourceIdMasked !== "sales-source-123456", "sales source id should be masked");
      assert(plan.mappingIdMasked !== "mapping-123456", "mapping id should be masked");
      assert(plan.messageIdMasked !== "message-123456", "message id should be masked");
      assert(plan.trackingIdMasked !== "tracking-123456", "tracking id should be masked");
    },
  },
  {
    name: "output does not contain secret hint values",
    run: () => {
      const plan = buildControlledReceiptSmokePlanFromCliArgs([
        "--environment",
        "local",
        "--tenant-id",
        "tenant-test-123456",
        "--phone-number-id",
        "phone-number-123456",
        "--business-account-id",
        "business-account-123456",
        "--sales-source-id",
        "sales-source-123456",
        "--mapping-id",
        "mapping-123456",
        "--tracking-id",
        "tracking-123456",
        "--message-id",
        "message-123456",
        "--amount",
        "123.45",
        "--currency",
        "BRL",
        "--external-order-id-prefix",
        CONTROLLED_SMOKE_REQUIRED_PREFIX,
        "--expected-provider",
        "whatsapp_assistant",
        "--expected-kill-switch-state",
        "on",
        "--bearer",
        "bearer-secret-value",
        "--raw-env",
        "raw-env-value",
      ]);
      assert(plan.ok, "unknown secret-ish args should be ignored in plan-only");
      assertNoRawSecretHints(plan);
    },
  },
  {
    name: "dangerous flags do not authorize write",
    run: () => {
      const allowWrite = buildControlledReceiptSmokePlanFromCliArgs(["--allow-write"]);
      const production = buildControlledReceiptSmokePlanFromCliArgs(["--production"]);
      assert(allowWrite.writePathAuthorized === false, "allow-write must not authorize");
      assert(production.writePathAuthorized === false, "production flag must not authorize");
      assert(!allowWrite.ok && !production.ok, "dangerous flags must block");
    },
  },
  {
    name: "source has no network database endpoint or persistence tokens",
    run: () => assertSourceHasNoDangerousTokens(),
  },
];

for (const test of tests) {
  try {
    test.run();
    console.log(`PASS ${test.name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    failures.push(`${test.name}: ${message}`);
    console.error(`FAIL ${test.name} - ${message}`);
  }
}

if (failures.length > 0) {
  console.error(JSON.stringify({ ok: false, failures }, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ ok: true, checks: tests.length }, null, 2));
}
