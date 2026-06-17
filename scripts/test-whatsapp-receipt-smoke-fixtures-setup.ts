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
  | { op: "selectWhere"; table: string; columns: string; filters: Record<string, string> };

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
}

// ── Tests ─────────────────────────────────────────────────────────────────────

async function run(): Promise<void> {
  const checks: Check[] = [];

  // ── T1: checkEnvironment blocks NODE_ENV=production ───────────────────────

  let envResult = checkEnvironment();
  withEnv({ NODE_ENV: "production" }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_production_node_env", !envResult.ok && envResult.env === "production");

  // ── T2: checkEnvironment blocks VERCEL_ENV=production ────────────────────

  withEnv({ VERCEL_ENV: "production", NODE_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_production_vercel_env", !envResult.ok && envResult.env === "production");

  // ── T3: checkEnvironment blocks VERCEL_ENV=preview ───────────────────────

  withEnv({ VERCEL_ENV: "preview", NODE_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_preview_vercel_env", !envResult.ok && envResult.env === "preview");

  // ── T4: checkEnvironment blocks APP_ENV=production ───────────────────────

  withEnv({ APP_ENV: "production", NODE_ENV: undefined, VERCEL_ENV: undefined }, () => {
    envResult = checkEnvironment();
  });
  addCheck(checks, "check_env_blocks_production_app_env", !envResult.ok && envResult.env === "production");

  // ── T5: checkEnvironment blocks supabase.co without ALLOW_LOCAL_SMOKE_DB ─

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdef.supabase.co",
      ALLOW_LOCAL_SMOKE_DB: undefined,
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(
    checks,
    "check_env_blocks_remote_without_allow_flag",
    !envResult.ok && envResult.env === "remote" && !envResult.allowLocalDb
  );

  // ── T6: checkEnvironment allows supabase.co WITH ALLOW_LOCAL_SMOKE_DB=true ─

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdef.supabase.co",
      ALLOW_LOCAL_SMOKE_DB: "true",
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(
    checks,
    "check_env_allows_remote_with_allow_flag",
    envResult.ok && envResult.allowLocalDb
  );

  // ── T7: checkEnvironment allows localhost ─────────────────────────────────

  withEnv(
    {
      NODE_ENV: undefined, VERCEL_ENV: undefined, APP_ENV: undefined,
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
      ALLOW_LOCAL_SMOKE_DB: undefined,
    },
    () => { envResult = checkEnvironment(); }
  );
  addCheck(checks, "check_env_allows_localhost", envResult.ok && envResult.env === "local");

  // ── T8: runSetup calls all 9 steps in correct order ──────────────────────

  const db8 = new FakeAdminDb();
  const setup8 = await runSetup(db8);
  const tableOrder = db8.ops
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

  // ── T9: runSetup returns ok manifest with required fields ─────────────────

  const requiredFields: (keyof SmokeFixturesManifest)[] = [
    "tenantId", "userId", "salesSourceId", "mappingId", "adId",
    "trackingLinkId", "trackingSessionId", "shortRef", "trackingId",
    "phoneNumberId", "businessAccountId", "trackingLinkSlug",
    "externalOrderId", "createdAt", "environment", "blockedReceiptWrite",
  ];
  const manifestOk = setup8.ok && requiredFields.every((f) => f in (setup8 as { manifest: SmokeFixturesManifest }).manifest);
  addCheck(checks, "setup_returns_manifest_with_required_fields", manifestOk);

  // ── T10: manifest has blockedReceiptWrite=true ────────────────────────────

  addCheck(
    checks,
    "setup_manifest_blocked_receipt_write_true",
    setup8.ok && (setup8 as { manifest: SmokeFixturesManifest }).manifest.blockedReceiptWrite === true
  );

  // ── T11: externalOrderId has required prefix ──────────────────────────────

  const externalOrderIdOk =
    setup8.ok &&
    (setup8 as { manifest: SmokeFixturesManifest }).manifest.externalOrderId.startsWith(
      CONTROLLED_SMOKE_REQUIRED_PREFIX
    );
  addCheck(checks, "setup_external_order_id_has_required_prefix", externalOrderIdOk);

  // ── T12: tracking_sessions insert uses ad_id, not tracking_link_id ────────

  const sessionInsert = db8.ops.find(
    (o) => o.op === "insert" && (o as { table: string }).table === "tracking_sessions"
  ) as { op: "insert"; table: string; data: Record<string, unknown> } | undefined;
  addCheck(
    checks,
    "setup_tracking_sessions_uses_ad_id_not_tracking_link_id",
    sessionInsert !== undefined &&
      "ad_id" in sessionInsert.data &&
      !("tracking_link_id" in sessionInsert.data)
  );

  // ── T13: tracking_links insert does NOT include uuid ad_id ───────────────

  const linkInsert = db8.ops.find(
    (o) => o.op === "insert" && (o as { table: string }).table === "tracking_links"
  ) as { op: "insert"; table: string; data: Record<string, unknown> } | undefined;
  addCheck(
    checks,
    "setup_tracking_links_insert_no_uuid_ad_id",
    linkInsert !== undefined && !("ad_id" in linkInsert.data)
  );

  // ── T14: runSetup aborts if pre-check finds existing active mapping ────────

  const db14 = new FakeAdminDb();
  db14.preCheckRows = [{ id: "existing-mapping-id" }];
  const setup14 = await runSetup(db14);
  addCheck(
    checks,
    "setup_aborts_if_precheck_finds_existing_mapping",
    !setup14.ok &&
      typeof (setup14 as { error: string }).error === "string" &&
      (setup14 as { error: string }).error.includes("active")
  );

  // ── T15: partial teardown runs on insert failure ──────────────────────────

  const db15 = new FakeAdminDb();
  db15.failOnOp = "insert:ads";
  const setup15 = await runSetup(db15);
  const hadPartialTeardown = db15.ops.some(
    (o) => o.op === "deleteWhere" || o.op === "deleteUser"
  );
  addCheck(
    checks,
    "setup_partial_teardown_on_insert_failure",
    !setup15.ok && hadPartialTeardown
  );

  // ── T16: runTeardown calls attribution_results before orders ─────────────

  const db16 = new FakeAdminDb();
  const manifest16 = makeTestManifest();
  // Return a fake order row so runTeardown captures an order_id and runs the attribution_results delete
  db16.selectWhere = async (table, columns, filters) => {
    db16.ops.push({ op: "selectWhere", table, columns, filters });
    if (table === "orders") return { data: [{ id: "fake-order-id-for-test" }], error: null };
    return { data: [], error: null };
  };
  await runTeardown(db16, manifest16);
  const deletes16 = db16.ops.filter((o) => o.op === "deleteWhere") as {
    op: "deleteWhere";
    table: string;
    filters: Record<string, string>;
  }[];
  const attrIdx16 = deletes16.findIndex((o) => o.table === "attribution_results");
  const ordersIdx16 = deletes16.findIndex((o) => o.table === "orders");
  addCheck(
    checks,
    "teardown_attribution_before_orders",
    attrIdx16 !== -1 && ordersIdx16 !== -1 && attrIdx16 < ordersIdx16,
    `attrIdx=${attrIdx16} ordersIdx=${ordersIdx16}`
  );

  // ── T17: runTeardown never deletes whatsapp_inbound_events ───────────────

  const touchedInbound = db16.ops.some(
    (o) =>
      (o.op === "deleteWhere") &&
      (o as { table: string }).table.includes("whatsapp_inbound_events")
  );
  addCheck(checks, "teardown_never_deletes_whatsapp_inbound_events", !touchedInbound);

  // ── T18: all teardown deleteWhere ops have tenant_id filter ──────────────

  const publicDeletes16 = deletes16.filter(
    (o) => o.table.startsWith("public.") || ["tracking_sessions", "tracking_links", "ads",
      "whatsapp_phone_number_mappings", "sales_sources", "orders", "attribution_results",
      "tracking_events", "tenant_members", "users_profile"].includes(o.table)
  );
  const missingTenantFilter = publicDeletes16.filter(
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

  // ── T19: runVerifyZeroResidue reports clean when all selects return empty ─

  const db19 = new FakeAdminDb();
  const manifest19 = makeTestManifest();
  const residue19 = await runVerifyZeroResidue(db19, manifest19);
  addCheck(checks, "verify_zero_residue_reports_clean_when_empty", residue19.clean);

  // ── T20: runVerifyZeroResidue reports residual when a table has rows ──────

  const db20 = new FakeAdminDb();
  const manifest20 = makeTestManifest();
  const origSelectWhere = db20.selectWhere.bind(db20);
  db20.selectWhere = async (table, columns, filters) => {
    if (table === "tenants") return { data: [{ id: manifest20.tenantId }], error: null };
    return origSelectWhere(table, columns, filters);
  };
  const residue20 = await runVerifyZeroResidue(db20, manifest20);
  addCheck(
    checks,
    "verify_zero_residue_reports_residual_table",
    !residue20.clean && residue20.residualTables.includes("tenants")
  );

  // ── T21: buildSmokeExternalOrderId has required prefix ───────────────────

  const eid = buildSmokeExternalOrderId();
  addCheck(
    checks,
    "build_smoke_external_order_id_has_prefix",
    eid.startsWith(CONTROLLED_SMOKE_REQUIRED_PREFIX)
  );

  // ── T22: externalOrderId has no UUID shape ────────────────────────────────

  addCheck(
    checks,
    "external_order_id_no_uuid_shape",
    !/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i.test(eid)
  );

  // ── T23: externalOrderId has no timestamp shape ───────────────────────────

  addCheck(
    checks,
    "external_order_id_no_timestamp_shape",
    !/\d{4}-\d{2}-\d{2}(?:t|T|\s)\d{2}:\d{2}/.test(eid) && !/\b\d{13}\b/.test(eid)
  );

  // ── T24: short_ref in manifest matches Crockford pattern ─────────────────

  const db24 = new FakeAdminDb();
  const setup24 = await runSetup(db24);
  const shortRefOk =
    setup24.ok &&
    /^OA-[A-Z2-9]{5}$/.test((setup24 as { manifest: SmokeFixturesManifest }).manifest.shortRef);
  addCheck(checks, "manifest_short_ref_matches_crockford_pattern", shortRefOk);

  // ── T25: phone_number_id in manifest satisfies guard ─────────────────────

  const db25 = new FakeAdminDb();
  const setup25 = await runSetup(db25);
  const phoneOk =
    setup25.ok &&
    /(?:test|fake|smoke|sandbox|fixture)/i.test(
      (setup25 as { manifest: SmokeFixturesManifest }).manifest.phoneNumberId
    );
  addCheck(checks, "manifest_phone_number_id_satisfies_guard", phoneOk);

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
