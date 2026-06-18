import { readFileSync } from "node:fs";
import {
  buildWhatsappReceiptPayload,
  type BuildWhatsappReceiptPayloadInput,
  type BuildWhatsappReceiptPayloadSuccess,
} from "../lib/origem-assistant/buildWhatsappReceiptPayload";
import { parseMerchantReply } from "../lib/origem-assistant/parseMerchantReply";

type Check = { name: string; ok: boolean; detail?: string };

function addCheck(checks: Check[], name: string, ok: boolean, detail?: string): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

function base(overrides: Partial<BuildWhatsappReceiptPayloadInput> = {}): BuildWhatsappReceiptPayloadInput {
  return {
    tenantId: "00000000-0000-0000-0000-000000000001",
    phoneNumberId: "phone-test-smoke-receipt",
    businessAccountId: "business-test-smoke-receipt",
    messageId: "wamid.HBgNNTUxMTk5MDAwMDAwMBUCABEYE",
    shortRef: "OA-SMKWB",
    amount: 197,
    ...overrides,
  };
}

function run(): void {
  const checks: Check[] = [];

  // ── T1: shortRef + amount valid → payload ok ────────────────────────────

  const r1 = buildWhatsappReceiptPayload(base());
  addCheck(checks, "shortref_amount_valid_ok", r1.ok === true);
  if (r1.ok) {
    addCheck(
      checks,
      "shortref_amount_valid_tracking_id",
      r1.receiptPayload.tracking_id === "OA-SMKWB"
    );
    addCheck(
      checks,
      "shortref_amount_valid_revenue",
      r1.receiptPayload.revenue === 197
    );
    addCheck(
      checks,
      "shortref_amount_valid_currency",
      r1.receiptPayload.currency === "BRL"
    );
  }

  // ── T2: trackingId without shortRef → payload ok ────────────────────────

  const r2 = buildWhatsappReceiptPayload(
    base({ shortRef: null, trackingId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" })
  );
  addCheck(checks, "tracking_id_without_shortref_ok", r2.ok === true);
  if (r2.ok) {
    addCheck(
      checks,
      "tracking_id_without_shortref_value",
      r2.receiptPayload.tracking_id === "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
    );
  }

  // ── T3: shortRef has priority over trackingId ───────────────────────────

  const r3 = buildWhatsappReceiptPayload(
    base({ shortRef: "OA-ABCDE", trackingId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" })
  );
  addCheck(
    checks,
    "shortref_priority_over_tracking_id",
    r3.ok === true && (r3 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.tracking_id === "OA-ABCDE"
  );

  // ── T4: missing tracking → error ───────────────────────────────────────

  const r4 = buildWhatsappReceiptPayload(base({ shortRef: null, trackingId: null }));
  addCheck(
    checks,
    "missing_tracking_error",
    !r4.ok && r4.code === "whatsapp_receipt_payload_tracking_missing"
  );

  // ── T5: both tracking empty strings → error ────────────────────────────

  const r5 = buildWhatsappReceiptPayload(base({ shortRef: "", trackingId: "" }));
  addCheck(
    checks,
    "empty_tracking_strings_error",
    !r5.ok && r5.code === "whatsapp_receipt_payload_tracking_missing"
  );

  // ── T6: amount 0 → error ───────────────────────────────────────────────

  const r6 = buildWhatsappReceiptPayload(base({ amount: 0 }));
  addCheck(
    checks,
    "amount_zero_error",
    !r6.ok && r6.code === "whatsapp_receipt_payload_invalid_amount"
  );

  // ── T7: amount negative → error ────────────────────────────────────────

  const r7 = buildWhatsappReceiptPayload(base({ amount: -50 }));
  addCheck(
    checks,
    "amount_negative_error",
    !r7.ok && r7.code === "whatsapp_receipt_payload_invalid_amount"
  );

  // ── T8: amount NaN → error ─────────────────────────────────────────────

  const r8 = buildWhatsappReceiptPayload(base({ amount: NaN }));
  addCheck(
    checks,
    "amount_nan_error",
    !r8.ok && r8.code === "whatsapp_receipt_payload_invalid_amount"
  );

  // ── T9: amount Infinity → error ────────────────────────────────────────

  const r9 = buildWhatsappReceiptPayload(base({ amount: Infinity }));
  addCheck(
    checks,
    "amount_infinity_error",
    !r9.ok && r9.code === "whatsapp_receipt_payload_invalid_amount"
  );

  // ── T10: currency absent → BRL ──────────────────────────────────────────

  const r10 = buildWhatsappReceiptPayload(base({ currency: null }));
  addCheck(
    checks,
    "currency_absent_defaults_brl",
    r10.ok === true && (r10 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.currency === "BRL"
  );

  // ── T11: currency undefined → BRL ──────────────────────────────────────

  const r11 = buildWhatsappReceiptPayload(base({ currency: undefined }));
  addCheck(
    checks,
    "currency_undefined_defaults_brl",
    r11.ok === true && (r11 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.currency === "BRL"
  );

  // ── T12: currency USD → error ──────────────────────────────────────────

  const r12 = buildWhatsappReceiptPayload(base({ currency: "USD" }));
  addCheck(
    checks,
    "currency_usd_error",
    !r12.ok && r12.code === "whatsapp_receipt_payload_currency_unsupported"
  );

  // ── T13: currency EUR → error ──────────────────────────────────────────

  const r13 = buildWhatsappReceiptPayload(base({ currency: "EUR" }));
  addCheck(
    checks,
    "currency_eur_error",
    !r13.ok && r13.code === "whatsapp_receipt_payload_currency_unsupported"
  );

  // ── T14: messageId absent → error ──────────────────────────────────────

  const r14 = buildWhatsappReceiptPayload(base({ messageId: "" }));
  addCheck(
    checks,
    "message_id_absent_error",
    !r14.ok && r14.code === "whatsapp_receipt_payload_message_id_missing"
  );

  // ── T15: phoneNumberId absent → error ──────────────────────────────────

  const r15 = buildWhatsappReceiptPayload(base({ phoneNumberId: "" }));
  addCheck(
    checks,
    "phone_number_id_absent_error",
    !r15.ok && r15.code === "whatsapp_receipt_payload_phone_number_id_missing"
  );

  // ── T16: production external_order_id deterministic ─────────────────────

  const prodInput = base({ mode: "production" });
  const rp1 = buildWhatsappReceiptPayload(prodInput);
  const rp2 = buildWhatsappReceiptPayload(prodInput);
  addCheck(
    checks,
    "production_external_order_id_deterministic",
    rp1.ok && rp2.ok &&
    (rp1 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id ===
    (rp2 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id
  );

  // ── T17: production external_order_id format ───────────────────────────

  if (rp1.ok) {
    const eid = (rp1 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id;
    const expected = `whatsapp:${prodInput.phoneNumberId}:${prodInput.businessAccountId}:${prodInput.messageId}`;
    addCheck(checks, "production_external_order_id_format", eid === expected, eid);
  }

  // ── T18: smoke external_order_id has prefix ─────────────────────────────

  const smokeInput = base({ mode: "smoke" });
  const rs = buildWhatsappReceiptPayload(smokeInput);
  addCheck(
    checks,
    "smoke_external_order_id_has_prefix",
    rs.ok && (rs as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id
      .startsWith("origem_smoke_whatsapp_receipt_")
  );

  // ── T19: smoke external_order_id includes trackingRef ───────────────────

  if (rs.ok) {
    const smokeEid = (rs as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id;
    addCheck(
      checks,
      "smoke_external_order_id_includes_tracking_ref",
      smokeEid.includes("OA-SMKWB")
    );
  }

  // ── T20: different messageId → different external_order_id ──────────────

  const rdiff1 = buildWhatsappReceiptPayload(base({ messageId: "msg-aaa" }));
  const rdiff2 = buildWhatsappReceiptPayload(base({ messageId: "msg-bbb" }));
  addCheck(
    checks,
    "different_message_id_different_external_order_id",
    rdiff1.ok && rdiff2.ok &&
    (rdiff1 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id !==
    (rdiff2 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id
  );

  // ── T21: sourceEventId equals external_order_id ─────────────────────────

  if (rp1.ok) {
    const s = rp1 as BuildWhatsappReceiptPayloadSuccess;
    addCheck(
      checks,
      "source_event_id_equals_external_order_id",
      s.sourceEventId === s.receiptPayload.external_order_id
    );
  }

  // ── T22: notes from messageText ─────────────────────────────────────────

  const rn = buildWhatsappReceiptPayload(base({ messageText: "OA-SMKWB venda R$ 197" }));
  addCheck(
    checks,
    "notes_from_message_text",
    rn.ok && (rn as BuildWhatsappReceiptPayloadSuccess).receiptPayload.notes === "OA-SMKWB venda R$ 197"
  );

  // ── T23: notes absent when messageText empty ────────────────────────────

  const rne = buildWhatsappReceiptPayload(base({ messageText: "" }));
  addCheck(
    checks,
    "notes_absent_when_empty",
    rne.ok && (rne as BuildWhatsappReceiptPayloadSuccess).receiptPayload.notes === undefined
  );

  // ── T24: notes absent when messageText null ─────────────────────────────

  const rnn = buildWhatsappReceiptPayload(base({ messageText: null }));
  addCheck(
    checks,
    "notes_absent_when_null",
    rnn.ok && (rnn as BuildWhatsappReceiptPayloadSuccess).receiptPayload.notes === undefined
  );

  // ── T25: notes truncated at 500 chars ───────────────────────────────────

  const longText = "A".repeat(600);
  const rl = buildWhatsappReceiptPayload(base({ messageText: longText }));
  addCheck(
    checks,
    "notes_truncated_at_500",
    rl.ok && (rl as BuildWhatsappReceiptPayloadSuccess).receiptPayload.notes?.length === 500
  );

  // ── T26: output does not contain tenant_id ──────────────────────────────

  if (r1.ok) {
    const payloadStr = JSON.stringify((r1 as BuildWhatsappReceiptPayloadSuccess).receiptPayload);
    addCheck(
      checks,
      "output_no_tenant_id",
      !payloadStr.includes("tenant_id") && !payloadStr.includes("tenantId")
    );
  }

  // ── T27: tenantId empty → error ─────────────────────────────────────────

  const rt = buildWhatsappReceiptPayload(base({ tenantId: "" }));
  addCheck(
    checks,
    "tenant_id_empty_error",
    !rt.ok && rt.code === "whatsapp_receipt_payload_tenant_id_missing"
  );

  // ── T28: businessAccountId absent → "none" in external_order_id ─────────

  const rba = buildWhatsappReceiptPayload(base({ businessAccountId: null, mode: "production" }));
  addCheck(
    checks,
    "business_account_id_absent_uses_none",
    rba.ok && (rba as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id.includes(":none:")
  );

  // ── T29: parseMerchantReply integration ─────────────────────────────────

  const parsed = parseMerchantReply("OA-SMKWB venda R$ 197");
  addCheck(
    checks,
    "parse_merchant_reply_extracts_sale",
    parsed.status === "parsed" && parsed.action === "sale" && parsed.amount === 197 && parsed.shortRef === "OA-SMKWB"
  );

  const rInteg = buildWhatsappReceiptPayload(base({
    shortRef: parsed.shortRef ?? null,
    amount: parsed.amount ?? 0,
    messageText: parsed.rawText,
  }));
  addCheck(
    checks,
    "parse_merchant_reply_integration_ok",
    rInteg.ok === true
  );
  if (rInteg.ok) {
    const s = rInteg as BuildWhatsappReceiptPayloadSuccess;
    addCheck(
      checks,
      "parse_merchant_reply_integration_tracking_id",
      s.receiptPayload.tracking_id === "OA-SMKWB"
    );
    addCheck(
      checks,
      "parse_merchant_reply_integration_revenue",
      s.receiptPayload.revenue === 197
    );
  }

  // ── T30: source guards — no Supabase, no fetch, no env ──────────────────

  const adapterSource = readFileSync(
    "lib/origem-assistant/buildWhatsappReceiptPayload.ts",
    "utf8"
  );
  addCheck(
    checks,
    "adapter_no_supabase_import",
    !adapterSource.includes("@supabase") && !adapterSource.includes("createClient")
  );
  const adapterHasFetch = /\bfetch\s*\(/.test(adapterSource);
  addCheck(checks, "adapter_no_fetch", !adapterHasFetch);
  addCheck(
    checks,
    "adapter_no_env",
    !adapterSource.includes("process.env")
  );
  addCheck(
    checks,
    "adapter_no_api_receipt",
    !adapterSource.includes("/api/receipt")
  );

  const testSource = readFileSync(
    "scripts/test-whatsapp-receipt-payload-adapter.ts",
    "utf8"
  );
  const hasRealSupabaseImport = /^import\s.*from\s+["']@supabase/m.test(testSource) ||
    /createClient\s*\(/.test(testSource);
  addCheck(checks, "test_no_supabase_import", !hasRealSupabaseImport);
  const hasRealFetch = /\bfetch\s*\(\s*[`"']/.test(testSource);
  addCheck(checks, "test_no_fetch", !hasRealFetch);
  const hasRealEnvRead = /process\.env\[/.test(testSource) || /process\.env\.(?!")/.test(testSource);
  addCheck(checks, "test_no_env_read", !hasRealEnvRead);

  // ── Summary ─────────────────────────────────────────────────────────────

  const passed = checks.filter((c) => c.ok).length;
  if (passed !== checks.length) {
    console.log(`\nSUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }
  console.log(`\nSUMMARY PASS ${passed}/${checks.length}`);
}

run();
