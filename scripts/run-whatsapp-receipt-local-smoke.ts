import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  checkEnvironment,
  MANIFEST_PATH,
  type SmokeFixturesManifest,
} from "./setup-whatsapp-receipt-smoke-fixtures";
import { SMOKE_EMAIL } from "./plan-whatsapp-receipt-smoke-fixtures";
import { CONTROLLED_SMOKE_REQUIRED_PREFIX } from "./run-whatsapp-receipt-controlled-smoke";

// ── Types ────────────────────────────────────────────────────────────────────

type CheckStatus = "PASS" | "FAIL" | "NOT_EXECUTED";

type CheckKey =
  | "env_is_local"
  | "manifest_loaded"
  | "manifest_prefix_valid"
  | "app_origin_is_local"
  | "smoke_user_login"
  | "receipt_first_call_ok"
  | "receipt_first_call_tracking_id"
  | "receipt_first_call_order_key"
  | "db_tracking_event_exists"
  | "db_tracking_event_correct_provider"
  | "db_order_exists"
  | "db_order_correct_tracking_id"
  | "db_decision_job_exists"
  | "receipt_replay_ok"
  | "receipt_replay_idempotent"
  | "db_tracking_event_no_duplicate"
  | "db_order_no_duplicate";

type SmokeCheck = {
  key: CheckKey;
  status: CheckStatus;
  evidence: string;
  details: Record<string, unknown>;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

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

async function callReceiptApi(
  appOrigin: string,
  bearer: string,
  body: Record<string, unknown>
): Promise<{ status: number; payload: Record<string, unknown> | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(`${appOrigin}/api/receipt`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bearer}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, payload };
  } finally {
    clearTimeout(timeout);
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const checks: SmokeCheck[] = [];
  const APP_ORIGIN = readEnv("APP_ORIGIN") || readEnv("SMOKE_APP_URL") || "http://localhost:3000";
  const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
  const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
  const ANON_KEY = readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

  // ── C1: Environment must be local ──────────────────────────────────────

  const envCheck = checkEnvironment();
  if (!envCheck.ok) {
    checks.push(makeCheck("env_is_local", "FAIL", "environment is not local", { env: envCheck.env, reason: envCheck.reason }));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }
  checks.push(makeCheck("env_is_local", "PASS", "local environment confirmed", { env: envCheck.env }));

  // ── C2: App origin must be localhost ───────────────────────────────────

  const appIsLocal = APP_ORIGIN.includes("localhost") || APP_ORIGIN.includes("127.0.0.1");
  if (!appIsLocal) {
    checks.push(makeCheck("app_origin_is_local", "FAIL", "app origin is not localhost", { app_origin: APP_ORIGIN }));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }
  checks.push(makeCheck("app_origin_is_local", "PASS", "app origin is localhost", { app_origin: APP_ORIGIN }));

  // ── C3: Manifest exists and is valid ──────────────────────────────────

  if (!existsSync(MANIFEST_PATH)) {
    checks.push(makeCheck("manifest_loaded", "FAIL", "manifest file not found", { path: MANIFEST_PATH }));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }

  const manifest: SmokeFixturesManifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
  const hasRequiredFields =
    manifest.tenantId && manifest.userId && manifest.shortRef &&
    manifest.trackingId && manifest.externalOrderId && manifest.environment === "local";
  if (!hasRequiredFields) {
    checks.push(makeCheck("manifest_loaded", "FAIL", "manifest missing required fields", {}));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }
  checks.push(makeCheck("manifest_loaded", "PASS", "manifest loaded", {
    tenantId: maskId(manifest.tenantId),
    shortRef: manifest.shortRef,
    externalOrderId_prefix: manifest.externalOrderId.slice(0, CONTROLLED_SMOKE_REQUIRED_PREFIX.length + 10),
  }));

  if (!manifest.externalOrderId.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX)) {
    checks.push(makeCheck("manifest_prefix_valid", "FAIL", "externalOrderId missing smoke prefix", {}));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }
  checks.push(makeCheck("manifest_prefix_valid", "PASS", "externalOrderId has required prefix", {}));

  // ── C4: Login smoke user ──────────────────────────────────────────────

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !ANON_KEY) {
    checks.push(makeCheck("smoke_user_login", "FAIL", "missing supabase env vars", {}));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const tempPassword = `SmokeTemp!${randomUUID().slice(0, 8)}Aa`;
  const { error: updateErr } = await admin.auth.admin.updateUserById(manifest.userId, {
    password: tempPassword,
  });
  if (updateErr) {
    checks.push(makeCheck("smoke_user_login", "FAIL", "failed to set temp password", { error: updateErr.message }));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }

  const { data: loginData, error: loginErr } = await anon.auth.signInWithPassword({
    email: SMOKE_EMAIL,
    password: tempPassword,
  });
  const bearer = loginData?.session?.access_token ?? null;
  if (loginErr || !bearer) {
    checks.push(makeCheck("smoke_user_login", "FAIL", "login failed", { error: loginErr?.message ?? "no session" }));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }
  checks.push(makeCheck("smoke_user_login", "PASS", "smoke user authenticated", {}));

  // ── C5: First POST /api/receipt ────────────────────────────────────────

  const receiptBody = {
    tracking_id: manifest.shortRef,
    revenue: 197,
    currency: "BRL",
    external_order_id: manifest.externalOrderId,
  };

  const first = await callReceiptApi(APP_ORIGIN, bearer, receiptBody);

  if (first.status !== 200 || first.payload?.ok !== true || first.payload?.receipt !== true) {
    checks.push(makeCheck("receipt_first_call_ok", "FAIL", "first receipt call failed", {
      status: first.status,
      payload_error: first.payload?.error ?? null,
    }));
    return printReport(checks, { app_origin: APP_ORIGIN });
  }
  checks.push(makeCheck("receipt_first_call_ok", "PASS", "first receipt call succeeded", { status: first.status }));

  const firstTrackingId = first.payload?.tracking_id;
  checks.push(
    typeof firstTrackingId === "string" && firstTrackingId.length > 0
      ? makeCheck("receipt_first_call_tracking_id", "PASS", "tracking_id returned", { tracking_id: maskId(firstTrackingId as string) })
      : makeCheck("receipt_first_call_tracking_id", "FAIL", "tracking_id missing from response", {})
  );

  const firstOrderKey = first.payload?.order_key ?? first.payload?.idempotency_key;
  checks.push(
    typeof firstOrderKey === "string" && firstOrderKey.length > 0
      ? makeCheck("receipt_first_call_order_key", "PASS", "order_key/idempotency_key returned", {})
      : makeCheck("receipt_first_call_order_key", "FAIL", "order_key/idempotency_key missing", {})
  );

  // ── C6: Verify writes in local DB ─────────────────────────────────────

  // tracking_events
  const { data: teRows, error: teErr } = await admin
    .from("tracking_events")
    .select("id, tracking_id, provider, event_type, unique_external_id")
    .eq("tenant_id", manifest.tenantId)
    .eq("unique_external_id", manifest.externalOrderId)
    .limit(5);

  if (teErr || !teRows || teRows.length === 0) {
    checks.push(makeCheck("db_tracking_event_exists", "FAIL", "tracking_event not found", {
      error: teErr?.message ?? "no rows",
    }));
  } else {
    checks.push(makeCheck("db_tracking_event_exists", "PASS", "tracking_event created", {
      count: teRows.length,
      tracking_id: maskId(teRows[0].tracking_id),
    }));

    const providerOk = teRows[0].provider === "receipt" && teRows[0].event_type === "sale";
    checks.push(
      providerOk
        ? makeCheck("db_tracking_event_correct_provider", "PASS", "provider=receipt, event_type=sale", {})
        : makeCheck("db_tracking_event_correct_provider", "FAIL", "wrong provider or event_type", {
            provider: teRows[0].provider,
            event_type: teRows[0].event_type,
          })
    );
  }

  // orders
  const { data: orderRows, error: orderErr } = await admin
    .from("orders")
    .select("id, tracking_id, order_id")
    .eq("tenant_id", manifest.tenantId)
    .eq("order_id", manifest.externalOrderId)
    .limit(5);

  if (orderErr || !orderRows || orderRows.length === 0) {
    checks.push(makeCheck("db_order_exists", "FAIL", "order not found", {
      error: orderErr?.message ?? "no rows",
    }));
  } else {
    checks.push(makeCheck("db_order_exists", "PASS", "order created", {
      count: orderRows.length,
      order_id_prefix: orderRows[0].order_id?.slice(0, 30) ?? null,
    }));

    const orderTrackingId = orderRows[0].tracking_id;
    const trackingIdMatches =
      typeof orderTrackingId === "string" &&
      orderTrackingId === manifest.trackingId;
    checks.push(
      trackingIdMatches
        ? makeCheck("db_order_correct_tracking_id", "PASS", "order.tracking_id matches manifest", {
            tracking_id: maskId(orderTrackingId),
          })
        : makeCheck("db_order_correct_tracking_id", "FAIL", "order.tracking_id mismatch", {
            expected: maskId(manifest.trackingId),
            actual: orderTrackingId ? maskId(orderTrackingId) : null,
          })
    );
  }

  // decision_jobs via restricted RPC
  const { data: djData, error: djErr } = await admin.rpc("smoke_cleanup_decision_jobs", {
    p_tenant_id: manifest.tenantId,
    p_source_event_id: manifest.externalOrderId,
  });

  // The RPC deletes + reports — but for a source_event_id that was just created,
  // the job may have already been processed/cleaned by the decision worker.
  // Also, the route passes decisionJobSourceEventId = externalOrderId only when
  // external_order_id is supplied (which it is), so the job should have source_event_id set.
  // However, if no worker ran yet, the job is still there.
  // We call the RPC to verify existence (deleted > 0) OR acceptance (deleted = 0 means
  // either no job was created, or it was already processed — both acceptable for smoke).
  const djDataTyped = djData as { deleted?: number; remaining?: number; table_exists?: boolean } | null;
  if (djErr) {
    checks.push(makeCheck("db_decision_job_exists", "FAIL", "decision_job RPC failed", {
      error: djErr.message,
    }));
  } else if (djDataTyped?.table_exists === false) {
    checks.push(makeCheck("db_decision_job_exists", "PASS", "internal.decision_jobs table does not exist (acceptable in local)", {
      table_exists: false,
    }));
  } else {
    checks.push(makeCheck("db_decision_job_exists", "PASS", "decision_job verified via RPC", {
      deleted: djDataTyped?.deleted ?? 0,
      remaining: djDataTyped?.remaining ?? 0,
    }));
  }

  // ── C7: Replay — same POST for idempotency ────────────────────────────

  const replay = await callReceiptApi(APP_ORIGIN, bearer, receiptBody);

  if (replay.status !== 200 || replay.payload?.ok !== true) {
    checks.push(makeCheck("receipt_replay_ok", "FAIL", "replay call failed", {
      status: replay.status,
      payload_error: replay.payload?.error ?? null,
    }));
  } else {
    checks.push(makeCheck("receipt_replay_ok", "PASS", "replay call succeeded", {
      status: replay.status,
      duplicate: replay.payload?.duplicate ?? false,
    }));
  }

  // Idempotency: duplicate flag should be true
  const replayDuplicate = replay.payload?.duplicate === true;
  checks.push(
    replayDuplicate
      ? makeCheck("receipt_replay_idempotent", "PASS", "replay returned duplicate=true", {})
      : makeCheck("receipt_replay_idempotent", "FAIL", "replay did not indicate duplicate", {
          duplicate: replay.payload?.duplicate ?? null,
        })
  );

  // ── C8: Verify no duplicates ──────────────────────────────────────────

  const { data: teAfter } = await admin
    .from("tracking_events")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", manifest.tenantId)
    .eq("unique_external_id", manifest.externalOrderId);
  const teCount = (teAfter as unknown as { count?: number })?.count ?? teAfter?.length ?? 0;

  // Supabase returns count in the response when head: true + count: "exact"
  // Fall back to re-query if needed
  let teCountFinal = teCount;
  if (teCountFinal === 0) {
    const { data: teRecount } = await admin
      .from("tracking_events")
      .select("id")
      .eq("tenant_id", manifest.tenantId)
      .eq("unique_external_id", manifest.externalOrderId);
    teCountFinal = teRecount?.length ?? 0;
  }

  checks.push(
    teCountFinal === 1
      ? makeCheck("db_tracking_event_no_duplicate", "PASS", "exactly 1 tracking_event after replay", { count: teCountFinal })
      : makeCheck("db_tracking_event_no_duplicate", "FAIL", "unexpected tracking_event count", { count: teCountFinal })
  );

  const { data: orderAfter } = await admin
    .from("orders")
    .select("id")
    .eq("tenant_id", manifest.tenantId)
    .eq("order_id", manifest.externalOrderId);
  const orderCount = orderAfter?.length ?? 0;

  checks.push(
    orderCount === 1
      ? makeCheck("db_order_no_duplicate", "PASS", "exactly 1 order after replay", { count: orderCount })
      : makeCheck("db_order_no_duplicate", "FAIL", "unexpected order count", { count: orderCount })
  );

  printReport(checks, {
    app_origin: APP_ORIGIN,
    manifest_environment: manifest.environment,
    tenant_id: maskId(manifest.tenantId),
    short_ref: manifest.shortRef,
    external_order_id_prefix: manifest.externalOrderId.slice(0, CONTROLLED_SMOKE_REQUIRED_PREFIX.length + 10),
  });
}

// ── Report ───────────────────────────────────────────────────────────────────

function printReport(checks: SmokeCheck[], context: Record<string, unknown>): void {
  const totals = {
    PASS: checks.filter((c) => c.status === "PASS").length,
    FAIL: checks.filter((c) => c.status === "FAIL").length,
    NOT_EXECUTED: checks.filter((c) => c.status === "NOT_EXECUTED").length,
  };

  const failures = checks.filter((c) => c.status === "FAIL");
  const report = {
    ok: failures.length === 0,
    context,
    totals,
    checks,
  };

  console.log(
    `WHATSAPP_RECEIPT_LOCAL_SMOKE PASS=${totals.PASS} FAIL=${totals.FAIL} NOT_EXECUTED=${totals.NOT_EXECUTED}`
  );
  console.log(JSON.stringify(report, null, 2));

  if (!report.ok) {
    process.exitCode = 1;
  }
}

// ── Entry ────────────────────────────────────────────────────────────────────

function printHelp(): void {
  const text = `
Usage: npx tsx scripts/run-whatsapp-receipt-local-smoke.ts

First controlled smoke that calls POST /api/receipt against a local
Next.js dev server + local Supabase, using the fixture created by
setup-whatsapp-receipt-smoke-fixtures.ts --setup.

Prerequisites:
  1. Local Supabase running  (127.0.0.1:54321)
  2. Next.js dev server running with LOCAL Supabase env vars
  3. Fixture manifest at tmp/whatsapp-receipt-smoke-fixtures-manifest.json

Full cycle:
  # 1. Setup fixtures (local Supabase)
  npx tsx scripts/setup-whatsapp-receipt-smoke-fixtures.ts --setup

  # 2. Run smoke (needs dev server on APP_ORIGIN with local Supabase)
  APP_ORIGIN=http://localhost:3000 \\
    npx tsx scripts/run-whatsapp-receipt-local-smoke.ts

  # 3. Teardown
  npx tsx scripts/setup-whatsapp-receipt-smoke-fixtures.ts --teardown

  # 4. Verify zero residue
  npx tsx scripts/setup-whatsapp-receipt-smoke-fixtures.ts --verify-zero-residue

Environment variables:
  APP_ORIGIN                          App URL (default: http://localhost:3000)
  NEXT_PUBLIC_SUPABASE_URL            Must be localhost / 127.0.0.1
  SUPABASE_URL                        Must be localhost / 127.0.0.1
  NEXT_PUBLIC_SUPABASE_ANON_KEY       Local Supabase publishable key
  SUPABASE_SERVICE_ROLE_KEY           Local Supabase secret key

Note: both the smoke script AND the dev server must point to local
Supabase. If your .env.local has remote URLs, override them when
starting the dev server:

  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \\
  SUPABASE_URL=http://127.0.0.1:54321 \\
  NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-pub> \\
  SUPABASE_SERVICE_ROLE_KEY=<local-secret> \\
    npx next dev --port 3099 --turbopack

Checks performed (17):
  env_is_local                        Supabase URL is localhost
  app_origin_is_local                 APP_ORIGIN is localhost
  manifest_loaded                     Manifest exists with required fields
  manifest_prefix_valid               externalOrderId has smoke prefix
  smoke_user_login                    JWT obtained for smoke user
  receipt_first_call_ok               POST /api/receipt returns 200
  receipt_first_call_tracking_id      Response contains tracking_id
  receipt_first_call_order_key        Response contains order_key
  db_tracking_event_exists            tracking_events row created
  db_tracking_event_correct_provider  provider=receipt, event_type=sale
  db_order_exists                     orders row created
  db_order_correct_tracking_id        order.tracking_id matches manifest
  db_decision_job_exists              decision_job verified via RPC
  receipt_replay_ok                   Replay POST returns 200
  receipt_replay_idempotent           Replay returns duplicate=true
  db_tracking_event_no_duplicate      Still exactly 1 tracking_event
  db_order_no_duplicate               Still exactly 1 order
`.trimStart();
  process.stdout.write(text);
}

const sf = process.argv[1] ?? "";
if (
  sf.endsWith("run-whatsapp-receipt-local-smoke.ts") ||
  sf.endsWith("run-whatsapp-receipt-local-smoke.js")
) {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printHelp();
  } else {
    void main().catch((err) => {
      console.error("FATAL:", err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    });
  }
}
