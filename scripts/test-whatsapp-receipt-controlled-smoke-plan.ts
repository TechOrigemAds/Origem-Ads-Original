import { readFileSync } from "node:fs";
import {
  CONTROLLED_SMOKE_REQUIRED_PREFIX,
  buildControlledReceiptSmokePlanFromCliArgs,
  createControlledReceiptSmokePlan,
  validateCleanupPlan,
  type ControlledSmokePlanInput,
  type ControlledSmokePlanOutput,
} from "./run-whatsapp-receipt-controlled-smoke";

type TestCase = {
  name: string;
  run: () => void;
};

const failures: string[] = [];

function assert(condition: unknown, message: string): asserts condition {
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

function validFixtureInput(overrides: Partial<ControlledSmokePlanInput> = {}): ControlledSmokePlanInput {
  return {
    mode: "fixture-checker-plan",
    environment: "local",
    tenantId: "tenant-smoke-123456",
    tenantSlug: "origem-smoke-whatsapp-receipt-tenant",
    authUserId: "auth-user-smoke-123456",
    authTenantId: "tenant-smoke-123456",
    phoneNumberId: "phone-test-smoke-123456",
    businessAccountId: "none",
    salesSourceId: "sales-source-smoke-123456",
    salesSourceTenantId: "tenant-smoke-123456",
    salesSourceProvider: "whatsapp_assistant",
    salesSourceStatus: "active",
    mappingId: "mapping-smoke-123456",
    mappingTenantId: "tenant-smoke-123456",
    mappingSalesSourceId: "sales-source-smoke-123456",
    trackingId: "tracking-smoke-abc123",
    trackingTenantId: "tenant-smoke-123456",
    trackingLinkSlug: "origem-smoke-whatsapp-receipt-link",
    messageId: "message-smoke-123456",
    amount: 123.45,
    currency: "BRL",
    prefix: CONTROLLED_SMOKE_REQUIRED_PREFIX,
    ...overrides,
  };
}

function okPlan(overrides: Partial<ControlledSmokePlanInput> = {}): ControlledSmokePlanOutput {
  const plan = createControlledReceiptSmokePlan(validInput(overrides));
  assert(plan.ok, `expected ok plan, got ${plan.reasonCode}`);
  return plan;
}

function okFixture(overrides: Partial<ControlledSmokePlanInput> = {}): ControlledSmokePlanOutput {
  const plan = createControlledReceiptSmokePlan(validFixtureInput(overrides));
  assert(plan.ok, `expected ok fixture checker plan, got ${plan.reasonCode}`);
  assert(plan.mode === "fixture-checker-plan", "expected fixture-checker-plan mode");
  return plan;
}

function okDryRun(overrides: Partial<ControlledSmokePlanInput> = {}): ControlledSmokePlanOutput {
  const plan = createControlledReceiptSmokePlan(validInput({ mode: "dry-run-local", ...overrides }));
  assert(plan.ok, `expected ok dry run, got ${plan.reasonCode}`);
  assert(plan.mode === "dry-run-local", "expected dry-run-local mode");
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

function blockedFixture(
  overrides: Partial<ControlledSmokePlanInput>,
  expectedCode: ControlledSmokePlanOutput["reasonCode"]
): void {
  const plan = createControlledReceiptSmokePlan(validFixtureInput(overrides));
  assert(!plan.ok, "expected blocked fixture checker plan");
  assert(plan.blocked, "expected blocked=true");
  assert(plan.blockCode === expectedCode, `expected ${expectedCode}, got ${plan.blockCode}`);
  assert(plan.writePathAuthorized === false, "blocked fixture must not authorize write path");
  assert(plan.receiptCallPlanned === false, "blocked fixture must not plan receipt call");
  assert(plan.supabasePlanned === false, "blocked fixture must not plan database access");
  assert(plan.cleanupPlanned === false, "blocked fixture must not plan cleanup execution");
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
    name: "dry-run-local valid with fakes returns ok",
    run: () => {
      const plan = okDryRun();
      assert(plan.fakeOnly === true, "dry-run-local should be fake only");
      assert(plan.notProofOfRealDatabase === true, "dry-run-local must not prove real database");
    },
  },
  {
    name: "dry-run-local keeps write path disabled",
    run: () => {
      const plan = okDryRun();
      assert(plan.writePathAuthorized === false, "dry-run-local must not authorize write path");
      assert(plan.receiptCallPlanned === false, "dry-run-local must not plan receipt call");
      assert(plan.supabasePlanned === false, "dry-run-local must not plan database access");
      assert(plan.cleanupPlanned === false, "dry-run-local must not plan cleanup");
    },
  },
  {
    name: "dry-run-local planned effects remain false",
    run: () => {
      const plan = okDryRun();
      assert(plan.wouldCallReceipt === false, "dry-run-local must not call receipt");
      assert(plan.wouldCreateOrder === false, "dry-run-local must not create order");
      assert(plan.wouldCreateTrackingEvent === false, "dry-run-local must not create tracking event");
    },
  },
  {
    name: "fake kill switch defaults off",
    run: () => {
      const plan = okDryRun({ fakeKillSwitchState: undefined });
      assert(plan.fakeKillSwitchState === "off", "fake kill switch should default off");
    },
  },
  {
    name: "fake kill switch on does not authorize write",
    run: () => {
      const plan = okDryRun({ fakeKillSwitchState: "on" });
      assert(plan.fakeKillSwitchState === "on", "fake kill switch should reflect on");
      assert(plan.writePathAuthorized === false, "fake kill switch on must not authorize write");
      assert(plan.receiptCallPlanned === false, "fake kill switch on must not plan receipt call");
    },
  },
  {
    name: "fake kill switch invalid blocks",
    run: () =>
      blocked(
        { mode: "dry-run-local", fakeKillSwitchState: "maybe" },
        "whatsapp_controlled_smoke_fake_kill_switch_invalid"
      ),
  },
  {
    name: "fake cross-tenant match passes",
    run: () => {
      const plan = okDryRun();
      assert(plan.fakeCrossTenantCheck?.status === "ok", "fake cross-tenant should pass");
      assert(
        plan.fakeCrossTenantCheck?.code === "whatsapp_controlled_smoke_fake_cross_tenant_ok",
        "fake cross-tenant ok code mismatch"
      );
    },
  },
  {
    name: "fake mapping tracking mismatch blocks",
    run: () =>
      blocked(
        { mode: "dry-run-local", fakeMappingTenantId: "tenant-other" },
        "whatsapp_controlled_smoke_fake_cross_tenant_mapping_mismatch"
      ),
  },
  {
    name: "fake auth tracking mismatch blocks",
    run: () =>
      blocked(
        {
          mode: "dry-run-local",
          fakeMappingTenantId: "tenant-other",
          fakeTrackingTenantId: "tenant-other",
        },
        "whatsapp_controlled_smoke_fake_cross_tenant_auth_mismatch"
      ),
  },
  {
    name: "fake replay new returns new local",
    run: () => {
      const plan = okDryRun();
      assert(plan.fakeReplayCheck?.status === "new_local", "fake replay should be new local");
    },
  },
  {
    name: "fake replay duplicate returns duplicate local",
    run: () => {
      const first = okDryRun();
      const plan = okDryRun({
        fakeExistingExternalOrderId: first.externalOrderId,
        fakeExistingAmount: first.amount,
        fakeExistingTrackingId: "tracking-123456",
      });
      assert(plan.fakeReplayCheck?.status === "duplicate_local", "fake replay should be duplicate local");
    },
  },
  {
    name: "fake replay amount mismatch blocks",
    run: () => {
      const first = okDryRun();
      blocked(
        {
          mode: "dry-run-local",
          fakeExistingExternalOrderId: first.externalOrderId,
          fakeExistingAmount: 999,
          fakeExistingTrackingId: "tracking-123456",
        },
        "whatsapp_controlled_smoke_fake_replay_amount_mismatch"
      );
    },
  },
  {
    name: "fake replay tracking mismatch blocks",
    run: () => {
      const first = okDryRun();
      blocked(
        {
          mode: "dry-run-local",
          fakeExistingExternalOrderId: first.externalOrderId,
          fakeExistingAmount: first.amount,
          fakeExistingTrackingId: "tracking-other",
        },
        "whatsapp_controlled_smoke_fake_replay_tracking_mismatch"
      );
    },
  },
  {
    name: "fake provider invalid blocks",
    run: () =>
      blocked(
        { mode: "dry-run-local", fakeMappingProvider: "other" },
        "whatsapp_controlled_smoke_fake_provider_invalid"
      ),
  },
  {
    name: "fake mapping inactive blocks",
    run: () =>
      blocked(
        { mode: "dry-run-local", fakeMappingStatus: "inactive" },
        "whatsapp_controlled_smoke_fake_mapping_status_invalid"
      ),
  },
  {
    name: "fake ids with edge whitespace block",
    run: () =>
      blocked(
        { mode: "dry-run-local", fakeUserId: " fake-user-local" },
        "whatsapp_controlled_smoke_edge_whitespace"
      ),
  },
  {
    name: "dry-run-local production blocks",
    run: () =>
      blocked(
        { mode: "dry-run-local", environment: "production" },
        "whatsapp_controlled_smoke_environment_blocked"
      ),
  },
  {
    name: "dry-run-local forbidden parameter blocks",
    run: () => {
      const plan = buildControlledReceiptSmokePlanFromCliArgs([
        "--mode",
        "dry-run-local",
        "--public-tenant-id",
        "tenant-public",
      ]);
      assert(!plan.ok, "forbidden parameter should block dry-run-local");
      assert(
        plan.blockCode === "whatsapp_controlled_smoke_forbidden_parameter",
        "forbidden parameter code mismatch"
      );
    },
  },
  {
    name: "dry-run-local masks fake ids",
    run: () => {
      const plan = okDryRun({
        fakeUserId: "fake-user-123456",
        fakeTrackingLinkId: "tracking-link-123456",
      });
      assert(plan.fakeTenantAuth?.userIdMasked !== "fake-user-123456", "fake user id should be masked");
      assert(
        plan.fakeTrackingSession?.trackingLinkIdMasked !== "tracking-link-123456",
        "fake tracking link id should be masked"
      );
      assert(plan.fakeWhatsappMapping?.mappingIdMasked !== "mapping-123456", "fake mapping id should be masked");
    },
  },
  {
    name: "dry-run-local output has no secret hint values",
    run: () => {
      const plan = okDryRun({
        fakeUserId: "fake-user-123456",
      });
      assertNoRawSecretHints(plan);
    },
  },
  {
    name: "fixture checker valid returns zero-write JSON plan",
    run: () => {
      const plan = okFixture();
      assert(plan.writePathAuthorized === false, "fixture checker must not authorize writes");
      assert(plan.receiptCallPlanned === false, "fixture checker must not plan receipt call");
      assert(plan.supabasePlanned === false, "fixture checker must not plan database access");
      assert(plan.cleanupPlanned === false, "fixture checker must not plan cleanup execution");
      assert(plan.executeControlledBlocked === true, "execute-controlled must remain blocked");
      assert(plan.notProofOfRealDatabase === true, "fixture checker is not database proof");
      assert(Array.isArray(plan.preCheckPlan) && plan.preCheckPlan.length > 0, "pre-check plan missing");
      assert(Array.isArray(plan.postCheckPlan) && plan.postCheckPlan.length > 0, "post-check plan missing");
      assert(Array.isArray(plan.cleanupPlan) && plan.cleanupPlan.length > 0, "cleanup plan missing");
      assert(Array.isArray(plan.blockers) && plan.blockers.length > 0, "blockers missing");
    },
  },
  {
    name: "fixture checker computes expected source event id",
    run: () => {
      const plan = okFixture();
      assert(
        plan.identifiers?.externalOrderId ===
          "origem_smoke_whatsapp_receipt_whatsapp:phone-test-smoke-123456:none:message-smoke-123456:tracking-smoke-abc123",
        "fixture external id mismatch"
      );
      assert(
        plan.identifiers?.expectedSourceEventId === plan.identifiers?.externalOrderId,
        "expected source event id must equal external order id"
      );
    },
  },
  {
    name: "fixture checker prefers provider event and short ref fallback",
    run: () => {
      const plan = okFixture({
        trackingId: undefined,
        shortRef: "OA-SMOKE",
        messageId: undefined,
        providerEventId: "provider-event-smoke",
      });
      assert(
        plan.identifiers?.externalOrderId ===
          "origem_smoke_whatsapp_receipt_whatsapp:phone-test-smoke-123456:none:provider-event-smoke:OA-SMOKE",
        "fixture fallback external id mismatch"
      );
    },
  },
  {
    name: "fixture checker sanitizes fixture ids",
    run: () => {
      const plan = okFixture();
      assert(plan.fixture?.tenant.id.masked !== "tenant-smoke-123456", "tenant id should be masked");
      assert(plan.fixture?.auth.userId.masked !== "auth-user-smoke-123456", "auth user id should be masked");
      assert(
        plan.fixture?.whatsappMapping.phoneNumberId.masked !== "phone-test-smoke-123456",
        "phone number id should be masked"
      );
    },
  },
  {
    name: "fixture checker plan targets expected artifacts",
    run: () => {
      const plan = okFixture();
      const targets = JSON.stringify([
        ...(plan.preCheckPlan ?? []),
        ...(plan.postCheckPlan ?? []),
        ...(plan.cleanupPlan ?? []),
      ]);
      for (const target of [
        "attribution_results",
        "orders",
        "tracking_events",
        "internal.decision_jobs",
        "tracking_sessions",
        "tracking_links",
        "sales_sources",
        "whatsapp_phone_number_mappings",
      ]) {
        assert(targets.includes(target), `missing planned target ${target}`);
      }
    },
  },
  {
    name: "fixture checker cli returns ok",
    run: () => {
      const plan = buildControlledReceiptSmokePlanFromCliArgs([
        "--mode",
        "fixture-checker-plan",
        "--environment",
        "local",
        "--tenant-id",
        "tenant-smoke-123456",
        "--tenant-slug",
        "origem-smoke-whatsapp-receipt-tenant",
        "--auth-user-id",
        "auth-user-smoke-123456",
        "--auth-tenant-id",
        "tenant-smoke-123456",
        "--phone-number-id",
        "phone-test-smoke-123456",
        "--business-account-id",
        "none",
        "--sales-source-id",
        "sales-source-smoke-123456",
        "--sales-source-tenant-id",
        "tenant-smoke-123456",
        "--sales-source-provider",
        "whatsapp_assistant",
        "--sales-source-status",
        "active",
        "--mapping-id",
        "mapping-smoke-123456",
        "--mapping-tenant-id",
        "tenant-smoke-123456",
        "--mapping-sales-source-id",
        "sales-source-smoke-123456",
        "--tracking-id",
        "tracking-smoke-abc123",
        "--tracking-tenant-id",
        "tenant-smoke-123456",
        "--tracking-link-slug",
        "origem-smoke-whatsapp-receipt-link",
        "--message-id",
        "message-smoke-123456",
        "--amount",
        "123.45",
        "--currency",
        "BRL",
        "--prefix",
        CONTROLLED_SMOKE_REQUIRED_PREFIX,
      ]);
      assert(plan.ok, `fixture checker cli should pass, got ${plan.reasonCode}`);
      assert(plan.mode === "fixture-checker-plan", "fixture cli mode mismatch");
    },
  },
  {
    name: "fixture checker production blocks",
    run: () =>
      blockedFixture(
        { environment: "production" },
        "whatsapp_controlled_smoke_environment_blocked"
      ),
  },
  {
    name: "fixture checker tenant mismatches block",
    run: () => {
      blockedFixture({ authTenantId: "tenant-other" }, "whatsapp_controlled_smoke_tenant_auth_mismatch");
      blockedFixture({ trackingTenantId: "tenant-other" }, "whatsapp_controlled_smoke_tracking_tenant_mismatch");
      blockedFixture(
        { salesSourceTenantId: "tenant-other" },
        "whatsapp_controlled_smoke_sales_source_tenant_mismatch"
      );
      blockedFixture({ mappingTenantId: "tenant-other" }, "whatsapp_controlled_smoke_mapping_tenant_mismatch");
    },
  },
  {
    name: "fixture checker mapping source mismatch blocks",
    run: () =>
      blockedFixture(
        { mappingSalesSourceId: "sales-source-other" },
        "whatsapp_controlled_smoke_mapping_sales_source_mismatch"
      ),
  },
  {
    name: "fixture checker provider status prefix currency and amount block",
    run: () => {
      blockedFixture({ salesSourceProvider: "other" }, "whatsapp_controlled_smoke_provider_invalid");
      blockedFixture({ salesSourceStatus: "inactive" }, "whatsapp_controlled_smoke_sales_source_status_invalid");
      blockedFixture({ prefix: "wrong_" }, "whatsapp_controlled_smoke_prefix_invalid");
      blockedFixture({ currency: "USD" }, "whatsapp_controlled_smoke_currency_unsupported");
      blockedFixture({ amount: 0 }, "whatsapp_controlled_smoke_invalid_amount");
    },
  },
  {
    name: "fixture checker missing tracking or event blocks",
    run: () => {
      blockedFixture({ trackingId: undefined, shortRef: undefined }, "whatsapp_controlled_smoke_tracking_missing");
      blockedFixture(
        { messageId: undefined, providerEventId: undefined },
        "whatsapp_controlled_smoke_event_id_missing"
      );
    },
  },
  {
    name: "fixture checker suspicious phone and non deterministic ids block",
    run: () => {
      blockedFixture(
        { phoneNumberId: "15551234567" },
        "whatsapp_controlled_smoke_phone_number_not_test_fixture"
      );
      blockedFixture(
        { trackingId: "550e8400-e29b-41d4-a716-446655440000" },
        "whatsapp_controlled_smoke_deterministic_identifier_invalid"
      );
      blockedFixture(
        { messageId: "2026-06-08T15:16:22" },
        "whatsapp_controlled_smoke_deterministic_identifier_invalid"
      );
    },
  },
  {
    name: "fixture checker edge whitespace blocks",
    run: () => blockedFixture({ trackingLinkSlug: " origem-smoke-link" }, "whatsapp_controlled_smoke_edge_whitespace"),
  },
  {
    name: "fixture checker forbidden parameters block",
    run: () => {
      for (const arg of [
        "--allow-write",
        "--receipt-url",
        "--api-url",
        "--supabase-url",
        "--supabase-service-role",
        "--service-role",
        "--db-url",
        "--execute",
        "--cleanup-now",
        "--production",
        "--public-tenant-id",
        "--message-from",
        "--display-phone-number",
      ]) {
        assertForbiddenCliArg(arg);
      }
    },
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
    name: "cleanup plan includes attribution_results before orders",
    run: () => {
      const plan = okFixture();
      const cleanup = plan.cleanupPlan ?? [];
      const attrIdx = cleanup.findIndex((s) => s.target === "attribution_results");
      const ordersIdx = cleanup.findIndex((s) => s.target === "orders" && !s.readOnly);
      assert(attrIdx !== -1, "attribution_results step must exist in cleanup plan");
      assert(ordersIdx !== -1, "orders cleanup step must exist in cleanup plan");
      assert(attrIdx < ordersIdx, `attribution_results (idx ${attrIdx}) must precede orders delete (idx ${ordersIdx})`);
    },
  },
  {
    name: "cleanup plan has read-order-id step before attribution",
    run: () => {
      const plan = okFixture();
      const cleanup = plan.cleanupPlan ?? [];
      const readIdx = cleanup.findIndex((s) => s.readOnly === true && s.capturesField === "orders.id");
      const attrIdx = cleanup.findIndex((s) => s.target === "attribution_results" && !s.readOnly);
      assert(readIdx !== -1, "read-order-id step must exist");
      assert(attrIdx !== -1, "attribution_results step must exist");
      assert(readIdx < attrIdx, `read-order-id (idx ${readIdx}) must precede attribution step (idx ${attrIdx})`);
    },
  },
  {
    name: "cleanup attribution step declares captured orders.id dependency",
    run: () => {
      const plan = okFixture();
      const cleanup = plan.cleanupPlan ?? [];
      const attrStep = cleanup.find((s) => s.target === "attribution_results" && !s.readOnly);
      assert(attrStep !== undefined, "attribution_results step must exist");
      assert(
        attrStep?.requiresCapturedField === "orders.id",
        "attribution step must declare requiresCapturedField = orders.id"
      );
    },
  },
  {
    name: "cleanup plan has no whatsapp_inbound_events step",
    run: () => {
      const plan = okFixture();
      const allTargets = (plan.cleanupPlan ?? []).map((s) => s.target ?? "");
      assert(!allTargets.includes("whatsapp_inbound_events"), "cleanup must not touch whatsapp_inbound_events");
    },
  },
  {
    name: "cleanup plan read-order-id step has prefix_guard filter",
    run: () => {
      const plan = okFixture();
      const cleanup = plan.cleanupPlan ?? [];
      const readStep = cleanup.find((s) => s.readOnly === true && s.capturesField === "orders.id");
      assert(readStep !== undefined, "read-order-id step must exist");
      assert(
        readStep?.filters?.["prefix_guard"] === CONTROLLED_SMOKE_REQUIRED_PREFIX,
        "read-order-id step must carry prefix_guard equal to required prefix"
      );
    },
  },
  {
    name: "cleanup plan all delete steps have tenant_id filter",
    run: () => {
      const plan = okFixture();
      const cleanup = plan.cleanupPlan ?? [];
      for (const step of cleanup) {
        if (!step.readOnly && step.target) {
          assert(
            !!step.filters && "tenant_id" in step.filters,
            `step ${step.key} is missing tenant_id filter`
          );
        }
      }
    },
  },
  {
    name: "cleanup decision_jobs step uses RPC with p_source_event_id filter",
    run: () => {
      const plan = okFixture();
      const cleanup = plan.cleanupPlan ?? [];
      const jobStep = cleanup.find((s) => s.target === "internal.decision_jobs");
      assert(jobStep !== undefined, "decision_jobs step must exist");
      assert(!!jobStep?.filters?.["p_source_event_id"], "decision_jobs step must filter by p_source_event_id");
      assert(!!jobStep?.filters?.["p_tenant_id"], "decision_jobs step must filter by p_tenant_id");
      assert(
        String(jobStep?.operation ?? "").includes("rpc:smoke_cleanup_decision_jobs"),
        "decision_jobs step must use smoke_cleanup_decision_jobs RPC"
      );
    },
  },
  {
    name: "validate cleanup plan passes for valid generated plan",
    run: () => {
      const plan = okFixture();
      const externalOrderId = plan.identifiers?.externalOrderId ?? "";
      assert(externalOrderId.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX), "fixture external id must have prefix");
      const result = validateCleanupPlan(plan.cleanupPlan ?? [], {
        tenantId: "tenant-smoke-123456",
        externalOrderId,
      });
      assert(result.ok === true, `validate should pass, got: ${!result.ok ? result.code : "ok"}`);
    },
  },
  {
    name: "validate cleanup plan rejects prefix-less external order id",
    run: () => {
      const plan = okFixture();
      const result = validateCleanupPlan(plan.cleanupPlan ?? [], {
        tenantId: "tenant-smoke-123456",
        externalOrderId: "no-prefix-here",
      });
      assert(!result.ok, "should reject wrong prefix");
      assert(result.code === "cleanup_external_order_id_prefix_invalid", `wrong code: ${result.code}`);
    },
  },
  {
    name: "validate cleanup plan rejects empty tenant id",
    run: () => {
      const plan = okFixture();
      const externalOrderId = plan.identifiers?.externalOrderId ?? "";
      const result = validateCleanupPlan(plan.cleanupPlan ?? [], {
        tenantId: "",
        externalOrderId,
      });
      assert(!result.ok, "should reject empty tenant");
      assert(result.code === "cleanup_tenant_id_required", `wrong code: ${result.code}`);
    },
  },
  {
    name: "validate cleanup plan rejects missing attribution_results step",
    run: () => {
      const plan = okFixture();
      const externalOrderId = plan.identifiers?.externalOrderId ?? "";
      const planWithoutAttribution = (plan.cleanupPlan ?? []).filter(
        (s) => s.target !== "attribution_results"
      );
      const result = validateCleanupPlan(planWithoutAttribution, {
        tenantId: "tenant-smoke-123456",
        externalOrderId,
      });
      assert(!result.ok, "should reject plan without attribution_results");
      assert(result.code === "cleanup_attribution_results_step_missing", `wrong code: ${result.code}`);
    },
  },
  {
    name: "validate cleanup plan rejects attribution_results after orders",
    run: () => {
      const plan = okFixture();
      const externalOrderId = plan.identifiers?.externalOrderId ?? "";
      const original = plan.cleanupPlan ?? [];
      const attrStep = original.find((s) => s.target === "attribution_results" && !s.readOnly);
      assert(attrStep !== undefined, "attribution step must exist in fixture plan");
      const swapped = original
        .filter((s) => s.target !== "attribution_results" || s.readOnly)
        .concat(attrStep!);
      const result = validateCleanupPlan(swapped, {
        tenantId: "tenant-smoke-123456",
        externalOrderId,
      });
      assert(!result.ok, "should reject attribution after orders");
      assert(
        result.code === "cleanup_attribution_results_must_precede_orders",
        `wrong code: ${result.code}`
      );
    },
  },
  {
    name: "validate cleanup plan rejects step targeting whatsapp_inbound_events",
    run: () => {
      const plan = okFixture();
      const externalOrderId = plan.identifiers?.externalOrderId ?? "";
      const poisoned = [
        ...(plan.cleanupPlan ?? []),
        {
          key: "bad-step",
          status: "planned" as const,
          target: "whatsapp_inbound_events",
          filters: { tenant_id: "tenant-smoke-123456" },
          stopOnFailure: true as const,
        },
      ];
      const result = validateCleanupPlan(poisoned, {
        tenantId: "tenant-smoke-123456",
        externalOrderId,
      });
      assert(!result.ok, "should reject step targeting whatsapp_inbound_events");
      assert(result.code === "cleanup_whatsapp_inbound_events_forbidden", `wrong code: ${result.code}`);
    },
  },
  {
    name: "validate cleanup plan rejects step without tenant_id filter",
    run: () => {
      const plan = okFixture();
      const externalOrderId = plan.identifiers?.externalOrderId ?? "";
      const untargeted = [
        ...(plan.cleanupPlan ?? []),
        {
          key: "step-no-tenant",
          status: "planned" as const,
          target: "orders",
          filters: { order_id: externalOrderId },
          stopOnFailure: true as const,
        },
      ];
      const result = validateCleanupPlan(untargeted, {
        tenantId: "tenant-smoke-123456",
        externalOrderId,
      });
      assert(!result.ok, "should reject step without tenant_id filter");
      assert(result.code === "cleanup_step_missing_tenant_id_filter", `wrong code: ${result.code}`);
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
