import {
  buildWhatsappReceiptCandidate,
  type BuildWhatsappReceiptCandidateInput,
  type BuildWhatsappReceiptCandidateResult,
} from "../lib/origem-assistant/buildWhatsappReceiptCandidate";

type TestCase = {
  name: string;
  run: () => string[];
};

function baseInput(): BuildWhatsappReceiptCandidateInput {
  return {
    tenantId: "tenant-123",
    mappingId: "mapping-123",
    salesSourceId: "source-123",
    phoneNumberId: "phone-123",
    trackingId: "trk-123",
    amount: 197,
  };
}

function expectOk(
  result: BuildWhatsappReceiptCandidateResult
): string[] | BuildWhatsappReceiptCandidateResult & { ok: true } {
  if (!result.ok) {
    return [`expected ok=true, got code=${result.code}`];
  }

  return result;
}

function expectFailureCode(
  result: BuildWhatsappReceiptCandidateResult,
  code: string
): string[] {
  if (result.ok) {
    return [`expected failure ${code}, got ok=true`];
  }

  return result.code === code
    ? []
    : [`expected failure ${code}, got ${result.code}`];
}

function runCandidate(
  overrides: Partial<BuildWhatsappReceiptCandidateInput> = {}
): BuildWhatsappReceiptCandidateResult {
  return buildWhatsappReceiptCandidate({
    ...baseInput(),
    ...overrides,
  });
}

function assertNoSideEffects(): string[] {
  const frozenInput = Object.freeze({
    ...baseInput(),
    shortRef: "OA-7F3KM",
    providerEventId: "wamid.provider.1",
    messageText: "paguei",
  });

  const before = JSON.stringify(frozenInput);
  const first = buildWhatsappReceiptCandidate(frozenInput);
  const second = buildWhatsappReceiptCandidate(frozenInput);
  const after = JSON.stringify(frozenInput);
  const failures: string[] = [];

  if (before !== after) {
    failures.push("input mutated");
  }

  if (JSON.stringify(first) !== JSON.stringify(second)) {
    failures.push("helper is not deterministic for the same input");
  }

  return failures;
}

const cases: TestCase[] = [
  {
    name: "candidate_valid_with_tracking_and_amount",
    run: () => {
      const result = runCandidate({ shortRef: "OA-7F3KM" });
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;

      const failures: string[] = [];
      if (ok.candidate.tenantId !== "tenant-123") failures.push("tenantId mismatch");
      if (ok.candidate.mappingId !== "mapping-123") failures.push("mappingId mismatch");
      if (ok.candidate.salesSourceId !== "source-123") failures.push("salesSourceId mismatch");
      if (ok.candidate.phoneNumberId !== "phone-123") failures.push("phoneNumberId mismatch");
      if (ok.candidate.trackingId !== "trk-123") failures.push("trackingId mismatch");
      if (ok.candidate.shortRef !== "OA-7F3KM") failures.push("shortRef mismatch");
      if (ok.candidate.amount !== 197) failures.push("amount mismatch");
      if (ok.candidate.rawConfidence !== "structured") failures.push("rawConfidence mismatch");
      return failures;
    },
  },
  {
    name: "sale_confirmed_always_false",
    run: () => {
      const result = runCandidate({ shortRef: "OA-7F3KM" });
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;
      return ok.candidate.saleConfirmed === false
        ? []
        : ["saleConfirmed must always be false"];
    },
  },
  {
    name: "currency_defaults_to_brl",
    run: () => {
      const result = runCandidate();
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;
      return ok.candidate.currency === "BRL"
        ? []
        : [`currency must default to BRL, got ${ok.candidate.currency}`];
    },
  },
  {
    name: "missing_tenant_returns_safe_error",
    run: () => expectFailureCode(runCandidate({ tenantId: "" }), "whatsapp_candidate_tenant_not_resolved"),
  },
  {
    name: "missing_mapping_returns_safe_error",
    run: () => expectFailureCode(runCandidate({ mappingId: "" }), "whatsapp_candidate_payload_unsupported"),
  },
  {
    name: "missing_sales_source_returns_safe_error",
    run: () => expectFailureCode(runCandidate({ salesSourceId: "" }), "whatsapp_candidate_payload_unsupported"),
  },
  {
    name: "missing_phone_returns_safe_error",
    run: () => expectFailureCode(runCandidate({ phoneNumberId: "" }), "whatsapp_candidate_payload_unsupported"),
  },
  {
    name: "phone_with_edge_whitespace_rejected",
    run: () =>
      expectFailureCode(
        runCandidate({ phoneNumberId: " phone-123 " }),
        "whatsapp_candidate_payload_unsupported"
      ),
  },
  {
    name: "missing_tracking_and_short_ref_rejected",
    run: () =>
      expectFailureCode(
        runCandidate({ trackingId: null, shortRef: null }),
        "whatsapp_candidate_tracking_missing"
      ),
  },
  {
    name: "missing_amount_rejected",
    run: () =>
      expectFailureCode(
        runCandidate({ amount: null }),
        "whatsapp_candidate_invalid_amount"
      ),
  },
  {
    name: "zero_amount_rejected",
    run: () =>
      expectFailureCode(
        runCandidate({ amount: 0 }),
        "whatsapp_candidate_invalid_amount"
      ),
  },
  {
    name: "negative_amount_rejected",
    run: () =>
      expectFailureCode(
        runCandidate({ amount: -10 }),
        "whatsapp_candidate_invalid_amount"
      ),
  },
  {
    name: "nan_amount_rejected",
    run: () =>
      expectFailureCode(
        runCandidate({ amount: Number.NaN }),
        "whatsapp_candidate_invalid_amount"
      ),
  },
  {
    name: "free_text_paguei_does_not_confirm_sale",
    run: () => {
      const result = runCandidate({ shortRef: "OA-7F3KM", messageText: "paguei" });
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;
      return ok.candidate.saleConfirmed === false
        ? []
        : ["free text 'paguei' must not confirm sale"];
    },
  },
  {
    name: "free_text_feito_does_not_confirm_sale",
    run: () => {
      const result = runCandidate({ shortRef: "OA-7F3KM", messageText: "feito" });
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;
      return ok.candidate.saleConfirmed === false
        ? []
        : ["free text 'feito' must not confirm sale"];
    },
  },
  {
    name: "message_from_not_accepted_as_tenant_authority",
    run: () =>
      expectFailureCode(
        runCandidate({ messageFrom: "5511999999999" }),
        "whatsapp_candidate_payload_unsupported"
      ),
  },
  {
    name: "display_phone_number_not_accepted_as_tenant_authority",
    run: () =>
      expectFailureCode(
        runCandidate({ displayPhoneNumber: "551130000000" }),
        "whatsapp_candidate_payload_unsupported"
      ),
  },
  {
    name: "public_tenant_not_accepted",
    run: () =>
      expectFailureCode(
        runCandidate({ publicTenantId: "tenant-from-payload" }),
        "whatsapp_candidate_payload_unsupported"
      ),
  },
  {
    name: "external_order_candidate_from_provider_event_keeps_sale_false",
    run: () => {
      const result = runCandidate({
        shortRef: "OA-7F3KM",
        providerEventId: "wamid.provider.1",
      });
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;

      const failures: string[] = [];
      if (ok.candidate.externalOrderIdCandidate !== "whatsapp:phone-123:wamid.provider.1") {
        failures.push("externalOrderIdCandidate must derive from providerEventId");
      }
      if (ok.candidate.saleConfirmed !== false) {
        failures.push("externalOrderIdCandidate must not change saleConfirmed");
      }
      return failures;
    },
  },
  {
    name: "external_order_candidate_from_message_id_keeps_sale_false",
    run: () => {
      const result = runCandidate({
        shortRef: "OA-7F3KM",
        messageId: "wamid.message.1",
      });
      const ok = expectOk(result);
      if (Array.isArray(ok)) return ok;

      const failures: string[] = [];
      if (ok.candidate.externalOrderIdCandidate !== "whatsapp:phone-123:wamid.message.1") {
        failures.push("externalOrderIdCandidate must derive from messageId");
      }
      if (ok.candidate.saleConfirmed !== false) {
        failures.push("messageId-derived candidate must not change saleConfirmed");
      }
      return failures;
    },
  },
  {
    name: "helper_has_no_observable_side_effects",
    run: assertNoSideEffects,
  },
];

let passed = 0;
let failed = 0;

for (const testCase of cases) {
  const failures = testCase.run();

  if (failures.length === 0) {
    passed += 1;
    console.log(`PASS ${testCase.name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${testCase.name}`);
    for (const failure of failures) {
      console.error(`  - ${failure}`);
    }
  }
}

if (failed > 0) {
  console.error(`FAIL ${failed}/${cases.length} failed, ${passed}/${cases.length} passed`);
  process.exit(1);
}

console.log(`PASS ${passed}/${cases.length} passed`);
