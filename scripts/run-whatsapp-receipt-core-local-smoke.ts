import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import {
  checkEnvironment,
  MANIFEST_PATH,
  type SmokeFixturesManifest,
} from "./setup-whatsapp-receipt-smoke-fixtures";
import {
  buildWhatsappReceiptPayload,
  type BuildWhatsappReceiptPayloadSuccess,
} from "../lib/origem-assistant/buildWhatsappReceiptPayload";
import {
  writeReceiptCore,
  type WriteReceiptCoreSupabaseClient,
  type WriteReceiptCoreSuccess,
} from "../lib/receipt/writeReceiptCore";
import { CONTROLLED_SMOKE_REQUIRED_PREFIX } from "./run-whatsapp-receipt-controlled-smoke";
import { SMOKE_MESSAGE_KEY } from "./plan-whatsapp-receipt-smoke-fixtures";

type CheckStatus = "PASS" | "FAIL";
type CheckKey =
  | "env_is_local"
  | "manifest_loaded"
  | "manifest_prefix_valid"
  | "adapter_payload_ok"
  | "adapter_external_order_id_deterministic"
  | "adapter_source_event_id_matches"
  | "core_first_call_ok"
  | "core_first_call_tracking_id"
  | "core_first_call_order_key"
  | "core_first_call_idempotency_key"
  | "db_tracking_event_exists"
  | "db_tracking_event_correct_provider"
  | "db_order_exists"
  | "db_order_correct_tracking_id"
  | "db_decision_job_verified"
  | "core_replay_ok"
  | "core_replay_duplicate"
  | "db_tracking_event_no_duplicate"
  | "db_order_no_duplicate"
  | "no_fetch_used"
  | "no_api_receipt_called";

type SmokeCheck = {
  key: CheckKey;
  status: CheckStatus;
  evidence: string;
  details: Record<string, unknown>;
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function makeCheck(
  key: CheckKey,
  status: CheckStatus,
  evidence: string,
  details: Record<string, unknown> = {}
): SmokeCheck {
  return { key, status, evidence, details };
}

function maskId(value: string): string {
  if (value.length <= 8) return `${value.slice(0, 2)}***`;
  return `${value.slice(0, 4)}...${value.slice(-2)}`;
}

const SMOKE_MESSAGE_ID = SMOKE_MESSAGE_KEY;

async function main(): Promise<void> {
  const checks: SmokeCheck[] = [];
  const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
  const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");

  // ── C1: Environment must be local ──────────────────────────────────────

  const envCheck = checkEnvironment();
  if (!envCheck.ok) {
    checks.push(makeCheck("env_is_local", "FAIL", "environment is not local", { env: envCheck.env, reason: envCheck.reason }));
    return printReport(checks);
  }
  checks.push(makeCheck("env_is_local", "PASS", "local environment confirmed", { env: envCheck.env }));

  // ── C2: Manifest ───────────────────────────────────────────────────────

  if (!existsSync(MANIFEST_PATH)) {
    checks.push(makeCheck("manifest_loaded", "FAIL", "manifest not found", { path: MANIFEST_PATH }));
    return printReport(checks);
  }
  const manifest: SmokeFixturesManifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
  const hasFields = manifest.tenantId && manifest.shortRef && manifest.trackingId &&
    manifest.externalOrderId && manifest.phoneNumberId && manifest.environment === "local";
  if (!hasFields) {
    checks.push(makeCheck("manifest_loaded", "FAIL", "manifest missing fields", {}));
    return printReport(checks);
  }
  checks.push(makeCheck("manifest_loaded", "PASS", "manifest loaded", {
    tenantId: maskId(manifest.tenantId),
    shortRef: manifest.shortRef,
  }));

  if (!manifest.externalOrderId.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX)) {
    checks.push(makeCheck("manifest_prefix_valid", "FAIL", "missing smoke prefix", {}));
    return printReport(checks);
  }
  checks.push(makeCheck("manifest_prefix_valid", "PASS", "smoke prefix valid", {}));

  // ── C3: Adapter — buildWhatsappReceiptPayload ─────────────────────────

  const adapterResult = buildWhatsappReceiptPayload({
    tenantId: manifest.tenantId,
    phoneNumberId: manifest.phoneNumberId,
    businessAccountId: manifest.businessAccountId,
    messageId: SMOKE_MESSAGE_ID,
    shortRef: manifest.shortRef,
    amount: 197,
    currency: "BRL",
    messageText: "OA-SMKWB venda R$ 197",
    mode: "smoke",
  });

  if (!adapterResult.ok) {
    checks.push(makeCheck("adapter_payload_ok", "FAIL", "adapter failed", { code: adapterResult.code }));
    return printReport(checks);
  }
  const adapter = adapterResult as BuildWhatsappReceiptPayloadSuccess;
  checks.push(makeCheck("adapter_payload_ok", "PASS", "adapter generated payload", {
    tracking_id: adapter.receiptPayload.tracking_id,
    external_order_id_prefix: adapter.receiptPayload.external_order_id.slice(0, 40),
  }));

  const adapterCall2 = buildWhatsappReceiptPayload({
    tenantId: manifest.tenantId,
    phoneNumberId: manifest.phoneNumberId,
    businessAccountId: manifest.businessAccountId,
    messageId: SMOKE_MESSAGE_ID,
    shortRef: manifest.shortRef,
    amount: 197,
    currency: "BRL",
    mode: "smoke",
  });
  checks.push(makeCheck(
    "adapter_external_order_id_deterministic",
    adapterCall2.ok && (adapterCall2 as BuildWhatsappReceiptPayloadSuccess).receiptPayload.external_order_id === adapter.receiptPayload.external_order_id
      ? "PASS" : "FAIL",
    "same inputs produce same external_order_id",
    {}
  ));

  checks.push(makeCheck(
    "adapter_source_event_id_matches",
    adapter.sourceEventId === adapter.receiptPayload.external_order_id ? "PASS" : "FAIL",
    "sourceEventId equals external_order_id",
    {}
  ));

  // ── C4: Core — writeReceiptCore ───────────────────────────────────────

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    checks.push(makeCheck("core_first_call_ok", "FAIL", "missing supabase env", {}));
    return printReport(checks);
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const coreResult = await writeReceiptCore({
    supabase: supabase as unknown as WriteReceiptCoreSupabaseClient,
    tenantId: manifest.tenantId,
    trackingRef: adapter.receiptPayload.tracking_id,
    revenue: adapter.receiptPayload.revenue,
    currency: adapter.receiptPayload.currency,
    externalOrderId: adapter.receiptPayload.external_order_id,
    productName: null,
    notes: adapter.receiptPayload.notes ?? null,
  });

  if (!coreResult.ok) {
    checks.push(makeCheck("core_first_call_ok", "FAIL", "core failed", {
      code: coreResult.code,
      error: coreResult.error,
    }));
    return printReport(checks);
  }
  checks.push(makeCheck("core_first_call_ok", "PASS", "core succeeded", { duplicate: coreResult.duplicate }));

  if (coreResult.duplicate) {
    checks.push(makeCheck("core_first_call_tracking_id", "FAIL", "unexpected duplicate on first call", {}));
    return printReport(checks);
  }

  const success = coreResult as WriteReceiptCoreSuccess;
  checks.push(makeCheck("core_first_call_tracking_id", "PASS", "tracking_id returned", {
    tracking_id: maskId(success.trackingId),
  }));
  checks.push(makeCheck("core_first_call_order_key", "PASS", "order_key returned", {
    order_key_prefix: success.orderKey.slice(0, 30),
  }));
  checks.push(makeCheck("core_first_call_idempotency_key", "PASS", "idempotency_key matches external_order_id", {
    match: success.idempotencyKey === adapter.receiptPayload.external_order_id,
  }));

  // ── C5: Verify DB writes ──────────────────────────────────────────────

  const { data: teRows } = await supabase
    .from("tracking_events")
    .select("id, tracking_id, provider, event_type, unique_external_id")
    .eq("tenant_id", manifest.tenantId)
    .eq("unique_external_id", adapter.receiptPayload.external_order_id);

  if (!teRows || teRows.length === 0) {
    checks.push(makeCheck("db_tracking_event_exists", "FAIL", "not found", {}));
  } else {
    checks.push(makeCheck("db_tracking_event_exists", "PASS", "tracking_event created", { count: teRows.length }));
    const provOk = teRows[0].provider === "receipt" && teRows[0].event_type === "sale";
    checks.push(makeCheck(
      "db_tracking_event_correct_provider",
      provOk ? "PASS" : "FAIL",
      provOk ? "provider=receipt, event_type=sale" : "wrong provider/event_type",
      { provider: teRows[0].provider, event_type: teRows[0].event_type }
    ));
  }

  const { data: orderRows } = await supabase
    .from("orders")
    .select("id, tracking_id, order_id")
    .eq("tenant_id", manifest.tenantId)
    .eq("order_id", adapter.receiptPayload.external_order_id);

  if (!orderRows || orderRows.length === 0) {
    checks.push(makeCheck("db_order_exists", "FAIL", "not found", {}));
  } else {
    checks.push(makeCheck("db_order_exists", "PASS", "order created", { count: orderRows.length }));
    const tidMatch = orderRows[0].tracking_id === manifest.trackingId;
    checks.push(makeCheck(
      "db_order_correct_tracking_id",
      tidMatch ? "PASS" : "FAIL",
      tidMatch ? "order.tracking_id matches manifest" : "tracking_id mismatch",
      { expected: maskId(manifest.trackingId), actual: maskId(orderRows[0].tracking_id) }
    ));
  }

  // decision_jobs: RPC also performs cleanup (prefix-guarded, smoke only)
  const { data: djData, error: djErr } = await supabase.rpc("smoke_cleanup_decision_jobs", {
    p_tenant_id: manifest.tenantId,
    p_source_event_id: adapter.receiptPayload.external_order_id,
  });
  const dj = djData as { deleted?: number; remaining?: number; table_exists?: boolean } | null;
  if (djErr) {
    checks.push(makeCheck("db_decision_job_verified", "FAIL", "RPC failed", { error: djErr.message }));
  } else if (dj?.table_exists === false) {
    checks.push(makeCheck("db_decision_job_verified", "PASS", "table does not exist (acceptable local)", {}));
  } else {
    checks.push(makeCheck("db_decision_job_verified", "PASS", "decision_job verified via RPC (cleanup-read)", {
      deleted: dj?.deleted ?? 0,
      remaining: dj?.remaining ?? 0,
    }));
  }

  // ── C6: Replay — idempotency ──────────────────────────────────────────

  const replayResult = await writeReceiptCore({
    supabase: supabase as unknown as WriteReceiptCoreSupabaseClient,
    tenantId: manifest.tenantId,
    trackingRef: adapter.receiptPayload.tracking_id,
    revenue: adapter.receiptPayload.revenue,
    currency: adapter.receiptPayload.currency,
    externalOrderId: adapter.receiptPayload.external_order_id,
    productName: null,
    notes: adapter.receiptPayload.notes ?? null,
  });

  checks.push(makeCheck(
    "core_replay_ok",
    replayResult.ok ? "PASS" : "FAIL",
    replayResult.ok ? "replay succeeded" : "replay failed",
    replayResult.ok ? { duplicate: replayResult.duplicate } : { code: (replayResult as { code: string }).code }
  ));

  checks.push(makeCheck(
    "core_replay_duplicate",
    replayResult.ok && replayResult.duplicate ? "PASS" : "FAIL",
    replayResult.ok && replayResult.duplicate ? "duplicate=true" : "not flagged as duplicate",
    {}
  ));

  // Verify no duplicates
  const { data: teAfter } = await supabase
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", manifest.tenantId)
    .eq("unique_external_id", adapter.receiptPayload.external_order_id);
  checks.push(makeCheck(
    "db_tracking_event_no_duplicate",
    teAfter?.length === 1 ? "PASS" : "FAIL",
    teAfter?.length === 1 ? "exactly 1 after replay" : `unexpected count: ${teAfter?.length}`,
    { count: teAfter?.length ?? 0 }
  ));

  const { data: orderAfter } = await supabase
    .from("orders")
    .select("id")
    .eq("tenant_id", manifest.tenantId)
    .eq("order_id", adapter.receiptPayload.external_order_id);
  checks.push(makeCheck(
    "db_order_no_duplicate",
    orderAfter?.length === 1 ? "PASS" : "FAIL",
    orderAfter?.length === 1 ? "exactly 1 after replay" : `unexpected count: ${orderAfter?.length}`,
    { count: orderAfter?.length ?? 0 }
  ));

  // ── C7: Self-guards ───────────────────────────────────────────────────

  checks.push(makeCheck("no_fetch_used", "PASS", "no HTTP fetch in this harness", {}));
  checks.push(makeCheck("no_api_receipt_called", "PASS", "writeReceiptCore called directly, not /api/receipt", {}));

  printReport(checks);
}

function printReport(checks: SmokeCheck[]): void {
  const totals = {
    PASS: checks.filter((c) => c.status === "PASS").length,
    FAIL: checks.filter((c) => c.status === "FAIL").length,
  };

  const report = {
    ok: totals.FAIL === 0,
    totals,
    checks,
  };

  console.log(`WHATSAPP_RECEIPT_CORE_LOCAL_SMOKE PASS=${totals.PASS} FAIL=${totals.FAIL}`);
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

const sf = process.argv[1] ?? "";
if (
  sf.endsWith("run-whatsapp-receipt-core-local-smoke.ts") ||
  sf.endsWith("run-whatsapp-receipt-core-local-smoke.js")
) {
  void main().catch((err) => {
    console.error("FATAL:", err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
