import { readFileSync } from "node:fs";
import {
  checkEnvironment,
  runSetup,
  runTeardown,
  runVerifyZeroResidue,
  buildSmokeExternalOrderId,
  type AdminDb,
  type SmokeFixturesManifest,
} from "./setup-whatsapp-receipt-smoke-fixtures";
import { CONTROLLED_SMOKE_REQUIRED_PREFIX } from "./run-whatsapp-receipt-controlled-smoke";
import { SMOKE_PHONE_NUMBER_ID, SMOKE_SHORT_REF } from "./plan-whatsapp-receipt-smoke-fixtures";

// ── Helpers ───────────────────────────────────────────────────────────────────

type Check = { name: string; ok: boolean; detail?: string };

function addCheck(checks: Check[], name: string, ok: boolean, detail?: string): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) saved[k] = process.env[k];
  try {
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function makeTestManifest(overrides: Partial<SmokeFixturesManifest> = {}): SmokeFixturesManifest {
  return {
    tenantId: "00000000-0000-0000-0000-000000000001",
    userId: "00000000-0000-0000-0000-000000000002",
    salesSourceId: "00000000-0000-0000-0000-000000000003",
    mappingId: "00000000-0000-0000-0000-000000000004",
    adId: "00000000-0000-0000-0000-000000000005",
    trackingLinkId: "00000000-0000-0000-0000-000000000006",
    trackingSessionId: "00000000-0000-0000-0000-000000000007",
    shortRef: SMOKE_SHORT_REF,
    trackingId: "00000000-0000-0000-0000-000000000007",
    phoneNumberId: SMOKE_PHONE_NUMBER_ID,
    businessAccountId: "business-test-smoke-receipt",
    trackingLinkSlug: "oa-smoke-whatsapp-receipt-testtest",
    externalOrderId: buildSmokeExternalOrderId(),
    createdAt: "2026-01-01T00:00:00.000Z",
    environment: "local",
    blockedReceiptWrite: true,
    ...overrides,
  };
}

type Op =
  | { op: "createUser"; email: string }
  | { op: "deleteUser"; userId: string }
  | { op: "insert"; table: string; data: Record<string, unknown> }
  | { op: "upsert"; table: string; data: Record<string, unknown>; onConflict?: string }
  | { op: "deleteWhere"; table: string; filters: Record<string, string> }
  | { op: "selectWhere"; table: string; columns: string; filters: Record<string, string> }
  | { op: "rpc"; fn: string; params: Record<string, unknown> };

class FakeAdminDb implements AdminDb {
  ops: Op[] = [];
  failOnOp: string | null = null;
  preCheckRows: Record<string, unknown>[] = [];

  async createUser(email: string) {
    this.ops.push({ op: "createUser", email });
    if (this.failOnOp === "createUser") return { error: "fake createUser failure" };
    return { userId: "fake-user-id-" + Math.random().toString(36).slice(2) };
  }

  async deleteUser(userId: string) {
    this.ops.push({ op: "deleteUser", userId });
    if (this.failOnOp === "deleteUser") return { error: "fake deleteUser failure" };
    return { error: null };
  }

  async insert(table: string, data: Record<string, unknown>) {
    this.ops.push({ op: "insert", table, data });
    if (this.failOnOp === `insert:${table}`) return { error: `fake insert failure on ${table}` };
    return { error: null };
  }

  async upsert(table: string, data: Record<string, unknown>, onConflict?: string) {
    this.ops.push({ op: "upsert", table, data, onConflict });
    return { error: null };
  }

  async deleteWhere(table: string, filters: Record<string, string>) {
    this.ops.push({ op: "deleteWhere", table, filters });
    return { error: null };
  }

  async selectWhere(table: string, columns: string, filters: Record<string, string>) {
    this.ops.push({ op: "selectWhere", table, columns, filters });
    if (table === "whatsapp_phone_number_mappings" && this.preCheckRows.length > 0) {
      return { data: this.preCheckRows, error: null };
    }
    return { data: [], error: null };
  }

  async rpc(fn: string, params: Record<string, unknown>) {
    this.ops.push({ op: "rpc", fn, params });
    return { data: { deleted: 0, remaining: 0, table_exists: true }, error: null };
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

async function run(): Promise<void> {
  const checks: Check[] = [];

  // ── T1: NODE_ENV=production is blocked ───────────────────────────────────

  let envResult = checkEnvironment();
  withEnv({ NODE_ENV: "production" }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_production_node_env", !envResult.ok && envResult.env === "production");

  // ── T2: VERCEL_ENV=production is blocked ─────────────────────────────────

  withEnv({ VERCEL_ENV: "production", NODE_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_production_vercel_env", !envResult.ok && envResult.env === "production");

  // ── T3: VERCEL_ENV=preview is blocked ────────────────────────────────────

  withEnv({ VERCEL_ENV: "preview", NODE_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_preview_vercel_env", !envResult.ok && envResult.env === "preview");

  // ── T4: APP_ENV=production is blocked ────────────────────────────────────

  withEnv({ APP_ENV: "production", NODE_ENV: undefined, VERCEL_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_production_app_env", !envResult.ok && envResult.env === "production");

  // ── T5: APP_ENV=preview is blocked ───────────────────────────────────────

  withEnv({ APP_ENV: "preview", NODE_ENV: undefined, VERCEL_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_preview_app_env", !envResult.ok && envResult.env === "preview");

  // ── T6: supabase.co without ALLOW_LOCAL_SMOKE_DB is blocked ─────────────

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdef.supabase.co",
      SUPABASE_URL: undefined,
      ALLOW_LOCAL_SMOKE_DB: undefined,
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(
    checks,
    "check_env_blocks_remote_supabase_co_no_flag",
    !envResult.ok && envResult.env === "remote"
  );

  // ── T7: supabase.co WITH ALLOW_LOCAL_SMOKE_DB=true is STILL blocked ──────

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdef.supabase.co",
      SUPABASE_URL: undefined,
      ALLOW_LOCAL_SMOKE_DB: "true",
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(
    checks,
    "check_env_blocks_remote_supabase_co_even_with_allow_flag",
    !envResult.ok && envResult.env === "remote"
  );

  // ── T8: SUPABASE_URL (secondary var) containing supabase.co is blocked ───

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      SUPABASE_URL: "https://xyz.supabase.co",
      ALLOW_LOCAL_SMOKE_DB: "true",
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(
    checks,
    "check_env_blocks_supabase_url_secondary_var",
    !envResult.ok && envResult.env === "remote"
  );

  // ── T9: localhost:54321 is allowed ───────────────────────────────────────

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
      SUPABASE_URL: undefined,
      ALLOW_LOCAL_SMOKE_DB: undefined,
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(checks, "check_env_allows_localhost_54321", envResult.ok && envResult.env === "local");

  // ── T10: 127.0.0.1:54321 is allowed ─────────────────────────────────────

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      SUPABASE_URL: undefined,
      ALLOW_LOCAL_SMOKE_DB: undefined,
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(checks, "check_env_allows_127_0_0_1", envResult.ok && envResult.env === "local");

  // ── T11: no local URL (unknown URL) is blocked ───────────────────────────

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "http://some-other-host:54321",
      SUPABASE_URL: undefined,
      ALLOW_LOCAL_SMOKE_DB: undefined,
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(
    checks,
    "check_env_blocks_unknown_non_local_url",
    !envResult.ok && envResult.env === "unknown"
  );

  // ── T12: runSetup calls all 9 steps in correct order ─────────────────────

  const db12 = new FakeAdminDb();
  const setup12 = await runSetup(db12);
  const tableOrder = db12.ops
    .filter((o) => o.op !== "selectWhere")
    .map((o) => (o.op === "createUser" ? "auth.users" : (o as { table: string }).table));

  const expectedOrder = [
    "auth.users",
    "tenants",
    "users_profile",
    "tenant_members",
    "sales_sources",
    "whatsapp_phone_number_mappings",
    "ads",
    "tracking_links",
    "tracking_sessions",
  ];
  const orderOk =
    expectedOrder.every((t, i) => tableOrder[i] === t) && tableOrder.length === 9;
  addCheck(
    checks,
    "setup_calls_all_9_steps_in_order",
    orderOk,
    orderOk ? undefined : `got: ${tableOrder.join(", ")}`
  );

  // ── T13: runSetup returns ok manifest with required fields ────────────────

  const requiredFields: (keyof SmokeFixturesManifest)[] = [
    "tenantId", "userId", "salesSourceId", "mappingId", "adId",
    "trackingLinkId", "trackingSessionId", "shortRef", "trackingId",
    "phoneNumberId", "businessAccountId", "trackingLinkSlug",
    "externalOrderId", "createdAt", "environment", "blockedReceiptWrite",
  ];
  const manifestOk =
    setup12.ok && requiredFields.every((f) => f in (setup12 as { manifest: SmokeFixturesManifest }).manifest);
  addCheck(checks, "setup_returns_manifest_with_required_fields", manifestOk);

  // ── T14: manifest has blockedReceiptWrite=true ────────────────────────────

  addCheck(
    checks,
    "setup_manifest_blocked_receipt_write_true",
    setup12.ok && (setup12 as { manifest: SmokeFixturesManifest }).manifest.blockedReceiptWrite === true
  );

  // ── T15: externalOrderId has required prefix ──────────────────────────────

  const externalOrderIdOk =
    setup12.ok &&
    (setup12 as { manifest: SmokeFixturesManifest }).manifest.externalOrderId.startsWith(
      CONTROLLED_SMOKE_REQUIRED_PREFIX
    );
  addCheck(checks, "setup_external_order_id_has_required_prefix", externalOrderIdOk);

  // ── T16: tracking_sessions insert uses ad_id, not tracking_link_id ────────

  const sessionInsert = db12.ops.find(
    (o) => o.op === "insert" && (o as { table: string }).table === "tracking_sessions"
  ) as { op: "insert"; table: string; data: Record<string, unknown> } | undefined;
  addCheck(
    checks,
    "setup_tracking_sessions_uses_ad_id_not_tracking_link_id",
    sessionInsert !== undefined &&
      "ad_id" in sessionInsert.data &&
      !("tracking_link_id" in sessionInsert.data)
  );

  // ── T17: tracking_links insert does NOT include uuid ad_id ───────────────

  const linkInsert = db12.ops.find(
    (o) => o.op === "insert" && (o as { table: string }).table === "tracking_links"
  ) as { op: "insert"; table: string; data: Record<string, unknown> } | undefined;
  addCheck(
    checks,
    "setup_tracking_links_insert_no_uuid_ad_id",
    linkInsert !== undefined && !("ad_id" in linkInsert.data)
  );

  // ── T18: runSetup aborts if pre-check finds existing active mapping ────────

  const db18 = new FakeAdminDb();
  db18.preCheckRows = [{ id: "existing-mapping-id" }];
  const setup18 = await runSetup(db18);
  addCheck(
    checks,
    "setup_aborts_if_precheck_finds_existing_mapping",
    !setup18.ok &&
      typeof (setup18 as { error: string }).error === "string" &&
      (setup18 as { error: string }).error.includes("active")
  );

  // ── T19: partial teardown runs on insert failure ──────────────────────────

  const db19 = new FakeAdminDb();
  db19.failOnOp = "insert:ads";
  const setup19 = await runSetup(db19);
  const hadPartialTeardown = db19.ops.some(
    (o) => o.op === "deleteWhere" || o.op === "deleteUser"
  );
  addCheck(
    checks,
    "setup_partial_teardown_on_insert_failure",
    !setup19.ok && hadPartialTeardown
  );

  // ── T20: runTeardown calls attribution_results before orders ─────────────

  const db20 = new FakeAdminDb();
  const manifest20 = makeTestManifest();
  db20.selectWhere = async (table, columns, filters) => {
    db20.ops.push({ op: "selectWhere", table, columns, filters });
    if (table === "orders") return { data: [{ id: "fake-order-id-for-test" }], error: null };
    return { data: [], error: null };
  };
  await runTeardown(db20, manifest20);
  const deletes20 = db20.ops.filter((o) => o.op === "deleteWhere") as {
    op: "deleteWhere";
    table: string;
    filters: Record<string, string>;
  }[];
  const attrIdx20 = deletes20.findIndex((o) => o.table === "attribution_results");
  const ordersIdx20 = deletes20.findIndex((o) => o.table === "orders");
  addCheck(
    checks,
    "teardown_attribution_before_orders",
    attrIdx20 !== -1 && ordersIdx20 !== -1 && attrIdx20 < ordersIdx20,
    `attrIdx=${attrIdx20} ordersIdx=${ordersIdx20}`
  );

  // ── T21: runTeardown never deletes whatsapp_inbound_events ───────────────

  const touchedInbound = db20.ops.some(
    (o) =>
      o.op === "deleteWhere" &&
      (o as { table: string }).table.includes("whatsapp_inbound_events")
  );
  addCheck(checks, "teardown_never_deletes_whatsapp_inbound_events", !touchedInbound);

  // ── T22: all teardown deleteWhere ops have tenant_id filter ──────────────

  const publicDeletes20 = deletes20.filter(
    (o) =>
      o.table.startsWith("public.") ||
      [
        "tracking_sessions", "tracking_links", "ads",
        "whatsapp_phone_number_mappings", "sales_sources", "orders",
        "attribution_results", "tracking_events", "tenant_members", "users_profile",
      ].includes(o.table)
  );
  const missingTenantFilter = publicDeletes20.filter(
    (o) => o.table !== "tenants" && !("tenant_id" in o.filters)
  );
  addCheck(
    checks,
    "teardown_all_public_deletes_have_tenant_filter",
    missingTenantFilter.length === 0,
    missingTenantFilter.length > 0
      ? `missing tenant_id: ${missingTenantFilter.map((o) => o.table).join(", ")}`
      : undefined
  );

  // ── T23: runVerifyZeroResidue reports clean when all selects return empty ─

  const db23 = new FakeAdminDb();
  const manifest23 = makeTestManifest();
  const residue23 = await runVerifyZeroResidue(db23, manifest23);
  addCheck(checks, "verify_zero_residue_reports_clean_when_empty", residue23.clean);

  // ── T24: runVerifyZeroResidue reports residual when a table has rows ──────

  const db24 = new FakeAdminDb();
  const manifest24 = makeTestManifest();
  const origSelectWhere24 = db24.selectWhere.bind(db24);
  db24.selectWhere = async (table, columns, filters) => {
    if (table === "tenants") return { data: [{ id: manifest24.tenantId }], error: null };
    return origSelectWhere24(table, columns, filters);
  };
  const residue24 = await runVerifyZeroResidue(db24, manifest24);
  addCheck(
    checks,
    "verify_zero_residue_reports_residual_table",
    !residue24.clean && residue24.residualTables.includes("tenants")
  );

  // ── T25: buildSmokeExternalOrderId has required prefix ───────────────────

  const eid = buildSmokeExternalOrderId();
  addCheck(
    checks,
    "build_smoke_external_order_id_has_prefix",
    eid.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX)
  );

  // ── T26: externalOrderId has no UUID shape ────────────────────────────────

  addCheck(
    checks,
    "external_order_id_no_uuid_shape",
    !/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(eid)
  );

  // ── T27: externalOrderId has no timestamp shape ───────────────────────────

  addCheck(
    checks,
    "external_order_id_no_timestamp_shape",
    !/\d{4}-\d{2}-\d{2}(?:t|T|\s)\d{2}:\d{2}/.test(eid) && !/\b\d{13}\b/.test(eid)
  );

  // ── T28: short_ref in manifest matches Crockford pattern ─────────────────

  const db28 = new FakeAdminDb();
  const setup28 = await runSetup(db28);
  const shortRefOk =
    setup28.ok &&
    /^OA-[A-Z2-9]{5}$/.test((setup28 as { manifest: SmokeFixturesManifest }).manifest.shortRef);
  addCheck(checks, "manifest_short_ref_matches_crockford_pattern", shortRefOk);

  // ── T29: phone_number_id in manifest satisfies guard ─────────────────────

  const db29 = new FakeAdminDb();
  const setup29 = await runSetup(db29);
  const phoneOk =
    setup29.ok &&
    /(?:test|fake|smoke|sandbox|fixture)/i.test(
      (setup29 as { manifest: SmokeFixturesManifest }).manifest.phoneNumberId
    );
  addCheck(checks, "manifest_phone_number_id_satisfies_guard", phoneOk);

  // ── T30–T35: Source-level guards (no real connections, no endpoints, no gate) ─

  const setupSource = readFileSync(
    "scripts/setup-whatsapp-receipt-smoke-fixtures.ts",
    "utf8"
  );

  addCheck(
    checks,
    "setup_source_no_api_receipt",
    !setupSource.includes("/api/receipt"),
    setupSource.includes("/api/receipt") ? "FOUND /api/receipt" : undefined
  );
  addCheck(
    checks,
    "setup_source_no_api_sale",
    !setupSource.includes("/api/sale"),
    setupSource.includes("/api/sale") ? "FOUND /api/sale" : undefined
  );
  addCheck(
    checks,
    "setup_source_no_api_webhooks_sale",
    !setupSource.includes("/api/webhooks/sale"),
    setupSource.includes("/api/webhooks/sale") ? "FOUND /api/webhooks/sale" : undefined
  );
  addCheck(
    checks,
    "setup_source_no_gate_enabled",
    !setupSource.includes("ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED"),
    setupSource.includes("ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED")
      ? "FOUND gate env var"
      : undefined
  );

  // Verify that --dry-run path exits before checkEnvironment is called.
  // In main(), the --dry-run branch calls process.exit(0) before the checkEnvironment() call.
  const dryRunExitIdx = setupSource.indexOf('process.exit(0)');
  const checkEnvCallIdx = setupSource.indexOf('const envCheck = checkEnvironment()');
  addCheck(
    checks,
    "setup_source_dry_run_exits_before_env_check",
    dryRunExitIdx !== -1 && checkEnvCallIdx !== -1 && dryRunExitIdx < checkEnvCallIdx
  );

  // Verify this test script itself has no createClient or real Supabase calls
  const testSource = readFileSync(
    "scripts/test-whatsapp-receipt-smoke-fixtures-setup.ts",
    "utf8"
  );
  // Use regex literals to avoid embedding the literal strings (self-referential match trap)
  const realAdminDbCallInTest = /createAdminDb\s*\(/.test(testSource);
  const realClientCallInTest = /createClient\s*\(/.test(testSource);
  addCheck(
    checks,
    "test_source_no_real_supabase_client",
    !realAdminDbCallInTest && !realClientCallInTest,
    realAdminDbCallInTest || realClientCallInTest
      ? "FOUND real Supabase client instantiation in test"
      : undefined
  );

  // ── T36: teardown order capture uses order_id as primary lookup ───────────

  const db36 = new FakeAdminDb();
  const manifest36 = makeTestManifest();
  db36.selectWhere = async (table, columns, filters) => {
    db36.ops.push({ op: "selectWhere", table, columns, filters });
    if (table === "orders" && "order_id" in filters) return { data: [{ id: "fake-order-pk-36" }], error: null };
    return { data: [], error: null };
  };
  await runTeardown(db36, manifest36);
  const orderSelects36 = db36.ops.filter(
    (o) => o.op === "selectWhere" && (o as { table?: string }).table === "orders"
  ) as { op: "selectWhere"; table: string; filters: Record<string, string> }[];
  const firstOrderSelect36 = orderSelects36[0];
  addCheck(
    checks,
    "teardown_order_capture_uses_order_id",
    firstOrderSelect36 !== undefined && "order_id" in firstOrderSelect36.filters
  );

  // ── T37: teardown orders delete uses order_id ───────────────────────────

  const orderDeletes37 = db36.ops.filter(
    (o) => o.op === "deleteWhere" && (o as { table?: string }).table === "orders"
  ) as { op: "deleteWhere"; table: string; filters: Record<string, string> }[];
  const hasOrderIdDelete37 = orderDeletes37.some((o) => "order_id" in o.filters);
  addCheck(checks, "teardown_orders_delete_uses_order_id", hasOrderIdDelete37);

  // ── T38: teardown orders also has external_order_id fallback delete ──────

  const hasExternalFallback38 = orderDeletes37.some((o) => "external_order_id" in o.filters);
  addCheck(checks, "teardown_orders_has_external_order_id_fallback", hasExternalFallback38);

  // ── T39: verify-zero-residue checks tracking_events ─────────────────────

  const db39 = new FakeAdminDb();
  const manifest39 = makeTestManifest();
  await runVerifyZeroResidue(db39, manifest39);
  const verifyCalls39 = db39.ops
    .filter((o) => o.op === "selectWhere")
    .map((o) => (o as { table: string }).table);
  addCheck(checks, "verify_checks_tracking_events", verifyCalls39.includes("tracking_events"));

  // ── T40: verify-zero-residue checks orders by order_id ──────────────────

  const orderVerify40 = db39.ops.find(
    (o) => o.op === "selectWhere" && (o as { table?: string }).table === "orders"
  ) as { filters: Record<string, string> } | undefined;
  addCheck(
    checks,
    "verify_checks_orders_by_order_id",
    orderVerify40 !== undefined && "order_id" in orderVerify40.filters
  );

  // ── T41: verify-zero-residue checks decision_jobs via RPC ───────────────

  const djRpc41 = db39.ops.find(
    (o) => o.op === "rpc" && (o as { fn?: string }).fn === "smoke_cleanup_decision_jobs"
  );
  addCheck(checks, "verify_checks_decision_jobs_via_rpc", djRpc41 !== undefined);

  // ── T42: verify-zero-residue detects residual tracking_events ───────────

  const db42 = new FakeAdminDb();
  const manifest42 = makeTestManifest();
  const origSelect42 = db42.selectWhere.bind(db42);
  db42.selectWhere = async (table, columns, filters) => {
    if (table === "tracking_events") return { data: [{ id: "residual-event" }], error: null };
    return origSelect42(table, columns, filters);
  };
  const residue42 = await runVerifyZeroResidue(db42, manifest42);
  addCheck(
    checks,
    "verify_detects_residual_tracking_events",
    !residue42.clean && residue42.residualTables.includes("tracking_events")
  );

  // ── T43: verify-zero-residue detects residual orders ────────────────────

  const db43 = new FakeAdminDb();
  const manifest43 = makeTestManifest();
  const origSelect43 = db43.selectWhere.bind(db43);
  db43.selectWhere = async (table, columns, filters) => {
    if (table === "orders") return { data: [{ id: "residual-order" }], error: null };
    return origSelect43(table, columns, filters);
  };
  const residue43 = await runVerifyZeroResidue(db43, manifest43);
  addCheck(
    checks,
    "verify_detects_residual_orders",
    !residue43.clean && residue43.residualTables.includes("orders")
  );

  // ── T44: verify-zero-residue detects residual decision_jobs ─────────────

  const db44 = new FakeAdminDb();
  const manifest44 = makeTestManifest();
  db44.rpc = async (fn, params) => {
    db44.ops.push({ op: "rpc", fn, params });
    return { data: { deleted: 1, remaining: 0, table_exists: true }, error: null };
  };
  const residue44 = await runVerifyZeroResidue(db44, manifest44);
  addCheck(
    checks,
    "verify_detects_residual_decision_jobs",
    !residue44.clean && residue44.residualTables.includes("internal.decision_jobs")
  );

  // ── T45: verify-zero-residue clean when decision_jobs RPC reports zero ──

  const db45 = new FakeAdminDb();
  const manifest45 = makeTestManifest();
  const residue45 = await runVerifyZeroResidue(db45, manifest45);
  addCheck(
    checks,
    "verify_clean_when_decision_jobs_rpc_zero",
    residue45.clean && !residue45.residualTables.includes("internal.decision_jobs")
  );

  // ── Summary ───────────────────────────────────────────────────────────────

  const passed = checks.filter((c) => c.ok).length;
  if (passed !== checks.length) {
    console.log(`\nSUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }
  console.log(`\nSUMMARY PASS ${passed}/${checks.length}`);
}

void run().catch((err) => {
  console.error(`FAIL unexpected_error — ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
