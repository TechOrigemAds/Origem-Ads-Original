import assert from "node:assert/strict";
import {
  PREVIEW_BLOCK_REASONS,
  derivePreviewEligibilityFromRow,
  resolveOfficialFlowDecision,
} from "../lib/preview/preview-eligibility";

type GateCase = {
  name: string;
  run: () => void;
};

function gateCase(name: string, run: () => void): GateCase {
  return { name, run };
}

const cases: GateCase[] = [
  gateCase("operacao_nova_vai_para_preview", () => {
    const eligibility = derivePreviewEligibilityFromRow({
      previewBusinessKey: "v1|tenant:tenant-a|axis:tenant|sig:new",
      existingState: null,
      suspiciousFingerprintReuse: false,
    });

    const decision = resolveOfficialFlowDecision({
      hasActiveSubscription: false,
      previewStatus: eligibility.status,
    });

    assert.equal(eligibility.status, "eligible");
    assert.equal(decision.destination, "/preview");
  }),
  gateCase("operacao_consumida_vai_para_paywall", () => {
    const eligibility = derivePreviewEligibilityFromRow({
      previewBusinessKey: "v1|tenant:tenant-a|axis:tenant|sig:consumed",
      existingState: {
        preview_consumed_at: "2026-03-29T12:00:00.000Z",
        preview_block_reason: PREVIEW_BLOCK_REASONS.consumed,
      },
      suspiciousFingerprintReuse: false,
    });

    const decision = resolveOfficialFlowDecision({
      hasActiveSubscription: false,
      previewStatus: eligibility.status,
    });

    assert.equal(eligibility.status, "blocked");
    assert.equal(eligibility.blockReason, PREVIEW_BLOCK_REASONS.consumed);
    assert.equal(decision.destination, "/paywall?entry=preview_blocked");
  }),
  gateCase("bloqueio_tem_preview_block_reason_deterministico", () => {
    const eligibility = derivePreviewEligibilityFromRow({
      previewBusinessKey: "v1|tenant:tenant-a|axis:tenant|sig:fingerprint",
      existingState: null,
      suspiciousFingerprintReuse: true,
    });

    assert.equal(eligibility.status, "blocked");
    assert.equal(eligibility.blockReason, PREVIEW_BLOCK_REASONS.fingerprintReuse);
  }),
  gateCase("assinatura_ativa_vai_para_dashboard", () => {
    const decision = resolveOfficialFlowDecision({
      hasActiveSubscription: true,
      previewStatus: "blocked",
    });

    assert.equal(decision.destination, "/dashboard");
  }),
];

for (const testCase of cases) {
  testCase.run();
  process.stdout.write(`PASS ${testCase.name}\n`);
}

process.stdout.write("PREVIEW_FLOW_LAUNCH_GATE=PASS\n");
