import {
  writeReceiptCore,
  type WriteReceiptCoreInput,
  type WriteReceiptCoreSupabaseClient,
  type WriteReceiptCoreResult,
} from "../lib/receipt/writeReceiptCore";

type Check = { name: string; ok: boolean; detail?: string };

function addCheck(checks: Check[], name: string, ok: boolean, detail?: string): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

type FakeSession = {
  tenant_id: string;
  ad_id: string | null;
  expires_at: string | null;
  tracking_id: string;
  short_ref: string | null;
};

type FakeOp =
  | { op: "select"; table: string; filters: Record<string, string> }
  | { op: "insert"; table: string; data: Record<string, unknown> }
  | { op: "rpc"; fn: string; params: Record<string, unknown> };

function createFakeClient(options: {
  session?: FakeSession | null;
  sessionError?: string | null;
  insertError?: { code?: string; message: string } | null;
  orderInsertError?: { code?: string; message: string } | null;
  rpcError?: string | null;
} = {}): WriteReceiptCoreSupabaseClient & { ops: FakeOp[] } {
  const ops: FakeOp[] = [];

  return {
    ops,
    from(table: string) {
      const filters: Record<string, string> = {};
      return {
        select(columns: string) {
          return {
            eq(column: string, value: string) {
              filters[column] = value;
              return this;
            },
            order() { return this; },
            limit() { return this; },
            maybeSingle() {
              ops.push({ op: "select", table, filters: { ...filters } });
              if (options.sessionError) {
                return Promise.resolve({ data: null, error: { message: options.sessionError } });
              }
              return Promise.resolve({ data: options.session ?? null, error: null });
            },
          };
        },
        insert(data: Record<string, unknown>) {
          ops.push({ op: "insert", table, data });
          if (table === "tracking_events" && options.insertError) {
            return Promise.resolve({ error: options.insertError });
          }
          if (table === "orders" && options.orderInsertError) {
            return Promise.resolve({ error: options.orderInsertError });
          }
          return Promise.resolve({ error: null });
        },
      };
    },
    rpc(fn: string, params: Record<string, unknown>) {
      ops.push({ op: "rpc", fn, params });
      if (options.rpcError) {
        return Promise.resolve({ error: { message: options.rpcError } });
      }
      return Promise.resolve({ error: null });
    },
  };
}

const VALID_SESSION: FakeSession = {
  tenant_id: "tenant-001",
  ad_id: "ad-001",
  expires_at: new Date(Date.now() + 86400000).toISOString(),
  tracking_id: "tracking-uuid-001",
  short_ref: "OA-SMKWB",
};

function baseInput(
  client: WriteReceiptCoreSupabaseClient,
  overrides: Partial<Omit<WriteReceiptCoreInput, "supabase">> = {}
): WriteReceiptCoreInput {
  return {
    supabase: client,
    tenantId: "tenant-001",
    trackingRef: "OA-SMKWB",
    revenue: 197,
    currency: "BRL",
    externalOrderId: "test-external-001",
    productName: null,
    notes: null,
    ...overrides,
  };
}

async function run(): Promise<void> {
  const checks: Check[] = [];

  // ── T1: session found → full write pipeline ─────────────────────────────

  const c1 = createFakeClient({ session: VALID_SESSION });
  const r1 = await writeReceiptCore(baseInput(c1));
  addCheck(checks, "session_found_ok", r1.ok === true && r1.duplicate === false);
  if (r1.ok && !r1.duplicate) {
    addCheck(checks, "session_found_tracking_id", r1.trackingId === "tracking-uuid-001");
    addCheck(checks, "session_found_order_key", typeof r1.orderKey === "string" && r1.orderKey.length > 0);
    addCheck(checks, "session_found_idempotency_key", r1.idempotencyKey === "test-external-001");
    addCheck(checks, "session_found_decision_job_warning_null", r1.decisionJobWarning === null);
  }

  const inserts1 = c1.ops.filter((o) => o.op === "insert") as { op: "insert"; table: string; data: Record<string, unknown> }[];
  const teInsert = inserts1.find((o) => o.table === "tracking_events");
  const orderInsert = inserts1.find((o) => o.table === "orders");
  addCheck(checks, "session_found_tracking_event_inserted", !!teInsert);
  addCheck(checks, "session_found_order_inserted", !!orderInsert);

  const rpcs1 = c1.ops.filter((o) => o.op === "rpc") as { op: "rpc"; fn: string; params: Record<string, unknown> }[];
  const djRpc = rpcs1.find((o) => o.fn === "enqueue_decision_job");
  addCheck(checks, "session_found_decision_job_enqueued", !!djRpc);
  if (djRpc) {
    addCheck(checks, "session_found_decision_job_source_event_id", djRpc.params.p_source_event_id === "test-external-001");
  }

  // ── T2: session not found → error ───────────────────────────────────────

  const c2 = createFakeClient({ session: null });
  const r2 = await writeReceiptCore(baseInput(c2));
  addCheck(
    checks,
    "session_not_found_error",
    !r2.ok && (r2 as Extract<WriteReceiptCoreResult, { ok: false }>).code === "receipt_core_tracking_not_found"
  );

  // ── T3: session expired → error ─────────────────────────────────────────

  const expiredSession = { ...VALID_SESSION, expires_at: new Date(Date.now() - 86400000).toISOString() };
  const c3 = createFakeClient({ session: expiredSession });
  const r3 = await writeReceiptCore(baseInput(c3));
  addCheck(
    checks,
    "session_expired_error",
    !r3.ok && (r3 as Extract<WriteReceiptCoreResult, { ok: false }>).code === "receipt_core_session_expired"
  );

  // ── T4: session lookup error → error ────────────────────────────────────

  const c4 = createFakeClient({ sessionError: "db connection failed" });
  const r4 = await writeReceiptCore(baseInput(c4));
  addCheck(
    checks,
    "session_lookup_error",
    !r4.ok && (r4 as Extract<WriteReceiptCoreResult, { ok: false }>).code === "receipt_core_session_lookup_error"
  );

  // ── T5: duplicate 23505 → duplicate true ────────────────────────────────

  const c5 = createFakeClient({
    session: VALID_SESSION,
    insertError: { code: "23505", message: "duplicate key" },
  });
  const r5 = await writeReceiptCore(baseInput(c5));
  addCheck(checks, "duplicate_23505_ok", r5.ok === true && r5.duplicate === true);
  if (r5.ok && r5.duplicate) {
    addCheck(checks, "duplicate_23505_idempotency_key", r5.idempotencyKey === "test-external-001");
  }

  // ── T6: tracking_event insert error (non-duplicate) → error ─────────────

  const c6 = createFakeClient({
    session: VALID_SESSION,
    insertError: { message: "column not found" },
  });
  const r6 = await writeReceiptCore(baseInput(c6));
  addCheck(
    checks,
    "tracking_event_insert_error",
    !r6.ok && (r6 as Extract<WriteReceiptCoreResult, { ok: false }>).code === "receipt_core_tracking_event_insert_error"
  );

  // ── T7: order insert error → error ──────────────────────────────────────

  const c7 = createFakeClient({
    session: VALID_SESSION,
    orderInsertError: { message: "orders schema mismatch" },
  });
  const r7 = await writeReceiptCore(baseInput(c7));
  // writeCanonicalOrder tries 3 payload variants; the fake returns error for all.
  // Since the fake always returns orderInsertError for table "orders", all 3 attempts fail.
  addCheck(
    checks,
    "order_insert_error",
    !r7.ok && (r7 as Extract<WriteReceiptCoreResult, { ok: false }>).code === "receipt_core_order_insert_error"
  );

  // ── T8: decision job error → ok with warning ───────────────────────────

  const c8 = createFakeClient({
    session: VALID_SESSION,
    rpcError: "rpc timeout",
  });
  const r8 = await writeReceiptCore(baseInput(c8));
  addCheck(checks, "decision_job_error_still_ok", r8.ok === true && r8.duplicate === false);
  if (r8.ok && !r8.duplicate) {
    addCheck(checks, "decision_job_error_has_warning", r8.decisionJobWarning === "rpc timeout");
  }

  // ── T9: externalOrderId present → idempotencyKey equals it ──────────────

  const c9 = createFakeClient({ session: VALID_SESSION });
  const r9 = await writeReceiptCore(baseInput(c9, { externalOrderId: "my-custom-id" }));
  addCheck(
    checks,
    "external_order_id_sets_idempotency_key",
    r9.ok && !r9.duplicate && (r9 as Extract<WriteReceiptCoreResult, { ok: true; duplicate: false }>).idempotencyKey === "my-custom-id"
  );

  // ── T10: externalOrderId null → generates fallback receipt:...:uuid ─────

  const c10 = createFakeClient({ session: VALID_SESSION });
  const r10 = await writeReceiptCore(baseInput(c10, { externalOrderId: null }));
  addCheck(
    checks,
    "null_external_order_id_generates_fallback",
    r10.ok && !r10.duplicate &&
    (r10 as Extract<WriteReceiptCoreResult, { ok: true; duplicate: false }>).idempotencyKey.startsWith("receipt:")
  );

  // ── T11: decision_job source_event_id is null when externalOrderId null ──

  const djRpc10 = c10.ops.find(
    (o) => o.op === "rpc" && (o as { fn: string }).fn === "enqueue_decision_job"
  ) as { params: Record<string, unknown> } | undefined;
  addCheck(
    checks,
    "null_external_order_id_decision_job_null_source",
    !!djRpc10 && djRpc10.params.p_source_event_id === null
  );

  // ── T12: tracking_events insert has correct provider and event_type ─────

  if (teInsert) {
    addCheck(checks, "tracking_event_provider_receipt", teInsert.data.provider === "receipt");
    addCheck(checks, "tracking_event_event_type_sale", teInsert.data.event_type === "sale");
    addCheck(checks, "tracking_event_tenant_id", teInsert.data.tenant_id === "tenant-001");
    addCheck(checks, "tracking_event_tracking_id", teInsert.data.tracking_id === "tracking-uuid-001");
  }

  // ── T13: trackingRef as UUID (no short_ref) → lookup by tracking_id ────

  const c13 = createFakeClient({
    session: { ...VALID_SESSION, short_ref: null },
  });
  const r13 = await writeReceiptCore(baseInput(c13, { trackingRef: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }));
  addCheck(checks, "uuid_tracking_ref_ok", r13.ok === true);
  const select13 = c13.ops.find((o) => o.op === "select") as { filters: Record<string, string> } | undefined;
  addCheck(
    checks,
    "uuid_tracking_ref_uses_tracking_id_filter",
    !!select13 && "tracking_id" in select13.filters
  );

  // ── T14: core does not depend on NextRequest/NextResponse ───────────────

  const { readFileSync } = await import("node:fs");
  const coreSource = readFileSync("lib/receipt/writeReceiptCore.ts", "utf8");
  addCheck(checks, "core_no_next_request", !coreSource.includes("NextRequest"));
  addCheck(checks, "core_no_next_response", !coreSource.includes("NextResponse"));
  addCheck(checks, "core_no_api_auth", !coreSource.includes("requireTenantContext"));

  // ── Summary ─────────────────────────────────────────────────────────────

  const passed = checks.filter((c) => c.ok).length;
  if (passed !== checks.length) {
    console.log(`\nSUMMARY FAIL ${passed}/${checks.length}`);
    process.exit(1);
  }
  console.log(`\nSUMMARY PASS ${passed}/${checks.length}`);
}

void run().catch((err) => {
  console.error("FAIL unexpected_error —", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
