import assert from "node:assert/strict";
import {
  PREVIEW_BLOCK_REASONS,
  buildPreviewBusinessKey,
  derivePreviewEligibilityFromRow,
  resolvePreviewBlockReason,
  resolveOfficialFlowDecision,
  type PreviewSignalSet,
} from "../lib/preview/preview-eligibility";

function runTest(name: string, testFn: () => void) {
  try {
    testFn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n`);
    throw error;
  }
}

runTest("same operation generates deterministic preview business key", () => {
  const inputA: PreviewSignalSet = {
    tenantId: "tenant-123",
    adAccountSignals: ["act_999", "ACT_111"],
    phoneSignals: ["+55 (11) 99999-8888"],
    domainSignals: ["https://Loja.Example.com/produto"],
  };

  const inputB: PreviewSignalSet = {
    tenantId: "tenant-123",
    adAccountSignals: ["act_111", "act_999"],
    phoneSignals: ["5511999998888"],
    domainSignals: ["loja.example.com"],
  };

  const resultA = buildPreviewBusinessKey(inputA);
  const resultB = buildPreviewBusinessKey(inputB);

  assert.equal(resultA.previewBusinessKey, resultB.previewBusinessKey);
  assert.equal(resultA.axis, "ad_account");
  assert.deepEqual(resultA.signalsUsed, resultB.signalsUsed);
});

runTest("different operations generate different preview business keys", () => {
  const operationA: PreviewSignalSet = {
    tenantId: "tenant-123",
    adAccountSignals: ["act_999"],
    phoneSignals: [],
    domainSignals: [],
  };

  const operationB: PreviewSignalSet = {
    tenantId: "tenant-123",
    adAccountSignals: ["act_888"],
    phoneSignals: [],
    domainSignals: [],
  };

  const keyA = buildPreviewBusinessKey(operationA).previewBusinessKey;
  const keyB = buildPreviewBusinessKey(operationB).previewBusinessKey;

  assert.notEqual(keyA, keyB);
});

runTest("preview is blocked when consumed already exists", () => {
  const result = derivePreviewEligibilityFromRow({
    previewBusinessKey: "v1|tenant:tenant-123|axis:ad_account|sig:abc",
    existingState: {
      preview_consumed_at: "2026-03-29T12:00:00.000Z",
      preview_block_reason: PREVIEW_BLOCK_REASONS.consumed,
    },
  });

  assert.equal(result.status, "blocked");
  assert.equal(result.blockReason, PREVIEW_BLOCK_REASONS.consumed);
});

runTest("preview is eligible when no consumed state exists", () => {
  const result = derivePreviewEligibilityFromRow({
    previewBusinessKey: "v1|tenant:tenant-123|axis:domain|sig:def",
    existingState: null,
  });

  assert.equal(result.status, "eligible");
  assert.equal(result.blockReason, null);
});

runTest("preview consumed gets deterministic reason when none is stored", () => {
  const reason = resolvePreviewBlockReason({
    previewConsumedAt: "2026-03-29T12:00:00.000Z",
    storedBlockReason: null,
    suspiciousFingerprintReuse: false,
  });

  assert.equal(reason, PREVIEW_BLOCK_REASONS.consumed);
});

runTest("suspicious fingerprint reuse gets deterministic reason", () => {
  const reason = resolvePreviewBlockReason({
    previewConsumedAt: null,
    storedBlockReason: null,
    suspiciousFingerprintReuse: true,
  });

  assert.equal(reason, PREVIEW_BLOCK_REASONS.fingerprintReuse);
});

runTest("eligible user goes to preview when subscription is not active", () => {
  const decision = resolveOfficialFlowDecision({
    hasActiveSubscription: false,
    previewStatus: "eligible",
  });

  assert.equal(decision.destination, "/preview");
  assert.equal(decision.reason, "eligible_preview");
});

runTest("blocked user goes to paywall when preview already consumed", () => {
  const decision = resolveOfficialFlowDecision({
    hasActiveSubscription: false,
    previewStatus: "blocked",
  });

  assert.equal(decision.destination, "/paywall?entry=preview_blocked");
  assert.equal(decision.reason, "blocked_preview");
});

runTest("active subscription goes to dashboard", () => {
  const decision = resolveOfficialFlowDecision({
    hasActiveSubscription: true,
    previewStatus: "blocked",
  });

  assert.equal(decision.destination, "/dashboard");
  assert.equal(decision.reason, "active_subscription");
});

runTest("user without active subscription does not fall back to dashboard", () => {
  const decision = resolveOfficialFlowDecision({
    hasActiveSubscription: false,
    previewStatus: "error",
  });

  assert.notEqual(decision.destination, "/dashboard");
  assert.equal(decision.destination, "/paywall?entry=preview_blocked");
});
