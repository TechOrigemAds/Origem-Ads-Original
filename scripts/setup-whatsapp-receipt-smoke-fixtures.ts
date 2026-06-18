import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { randomUUID } from "node:crypto";
import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import {
  SMOKE_TENANT_NAME,
  SMOKE_TENANT_SLUG,
  SMOKE_EMAIL,
  SMOKE_PHONE_NUMBER_ID,
  SMOKE_BUSINESS_ACCOUNT_ID,
  SMOKE_SHORT_REF,
  buildFixturesPlan,
} from "./plan-whatsapp-receipt-smoke-fixtures";
import {
  CONTROLLED_SMOKE_REQUIRED_PREFIX,
  CONTROLLED_SMOKE_REQUIRED_PROVIDER,
} from "./run-whatsapp-receipt-controlled-smoke";

// ── Constants ─────────────────────────────────────────────────────────────────

export const MANIFEST_PATH = "tmp/whatsapp-receipt-smoke-fixtures-manifest.json";

// ── Types ─────────────────────────────────────────────────────────────────────

export type SmokeFixturesManifest = {
  tenantId: string;
  userId: string;
  salesSourceId: string;
  mappingId: string;
  adId: string;
  trackingLinkId: string;
  trackingSessionId: string;
  shortRef: string;
  trackingId: string;
  phoneNumberId: string;
  businessAccountId: string;
  trackingLinkSlug: string;
  externalOrderId: string;
  createdAt: string;
  environment: string;
  blockedReceiptWrite: true;
};

export type EnvCheckResult =
  | { ok: true; env: string }
  | { ok: false; env: string; reason: string };

export type AdminDb = {
  createUser(email: string): Promise<{ userId: string } | { error: string }>;
  deleteUser(userId: string): Promise<{ error: string | null }>;
  insert(table: string, data: Record<string, unknown>): Promise<{ error: string | null }>;
  upsert(
    table: string,
    data: Record<string, unknown>,
    onConflict?: string
  ): Promise<{ error: string | null }>;
  deleteWhere(
    table: string,
    filters: Record<string, string>
  ): Promise<{ error: string | null }>;
  selectWhere(
    table: string,
    columns: string,
    filters: Record<string, string>
  ): Promise<{ data: Record<string, unknown>[] | null; error: string | null }>;
  rpc(
    fn: string,
    params: Record<string, unknown>
  ): Promise<{ data: unknown; error: string | null }>;
};

export type SetupResult =
  | { ok: true; manifest: SmokeFixturesManifest }
  | { ok: false; error: string; partialTeardownDone: boolean; residual: string[] };

export type TeardownResult = {
  ok: boolean;
  stepsCompleted: string[];
  stepsFailed: string[];
};

export type ZeroResidueResult = {
  clean: boolean;
  residualTables: string[];
};

// ── Environment check ─────────────────────────────────────────────────────────

export function checkEnvironment(): EnvCheckResult {
  const nodeEnv = process.env.NODE_ENV?.trim() ?? "";
  const vercelEnv = process.env.VERCEL_ENV?.trim() ?? "";
  const appEnv = process.env.APP_ENV?.trim() ?? "";

  if (nodeEnv === "production")
    return { ok: false, env: "production", reason: "NODE_ENV=production" };
  if (vercelEnv === "production")
    return { ok: false, env: "production", reason: "VERCEL_ENV=production" };
  if (vercelEnv === "preview")
    return { ok: false, env: "preview", reason: "VERCEL_ENV=preview" };
  if (appEnv === "production")
    return { ok: false, env: "production", reason: "APP_ENV=production" };
  if (appEnv === "preview")
    return { ok: false, env: "preview", reason: "APP_ENV=preview" };

  // Check both URL env vars — ALLOW_LOCAL_SMOKE_DB cannot override this block
  const candidateUrls = [
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "",
    process.env.SUPABASE_URL?.trim() ?? "",
  ].filter(Boolean);

  for (const url of candidateUrls) {
    if (url.includes("supabase.co") || url.includes("supabase.io")) {
      return {
        ok: false,
        env: "remote",
        reason: "Remote Supabase URL detected. This script is local-only (localhost / 127.0.0.1).",
      };
    }
  }

  const isLocal = candidateUrls.some(
    (url) => url.includes("localhost") || url.includes("127.0.0.1")
  );

  if (!isLocal) {
    return {
      ok: false,
      env: "unknown",
      reason: "No local Supabase URL found. Requires localhost:54321 or 127.0.0.1:54321.",
    };
  }

  return { ok: true, env: "local" };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function buildSmokeExternalOrderId(): string {
  return `${CONTROLLED_SMOKE_REQUIRED_PREFIX}whatsapp:${SMOKE_PHONE_NUMBER_ID}:${SMOKE_BUSINESS_ACCOUNT_ID}:message-smoke-receipt:${SMOKE_SHORT_REF}`;
}

function assertNoSecretsInManifest(manifest: SmokeFixturesManifest): void {
  const secretKw = ["key", "secret", "token", "password", "bearer", "credential"];
  for (const k of Object.keys(manifest)) {
    if (secretKw.some((kw) => k.toLowerCase().includes(kw))) {
      throw new Error(`manifest field '${k}' matches secret keyword pattern`);
    }
  }
}

// ── Real AdminDb factory ──────────────────────────────────────────────────────

export function createAdminDb(supabaseUrl: string, serviceRoleKey: string): AdminDb {
  const sb = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async createUser(email) {
      const { data, error } = await sb.auth.admin.createUser({
        email,
        password: randomUUID(),
        email_confirm: true,
      });
      if (error || !data?.user?.id)
        return { error: error?.message ?? "createUser returned no id" };
      return { userId: data.user.id };
    },
    async deleteUser(userId) {
      const { error } = await sb.auth.admin.deleteUser(userId);
      return { error: error?.message ?? null };
    },
    async insert(table, data) {
      const { error } = await sb.from(table).insert(data);
      return { error: error?.message ?? null };
    },
    async upsert(table, data, onConflict) {
      const opts = onConflict ? { onConflict } : undefined;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (sb.from(table) as any).upsert(data, opts);
      return { error: (error as { message?: string } | null)?.message ?? null };
    },
    async deleteWhere(table, filters) {
      if (Object.keys(filters).length === 0)
        return { error: "deleteWhere: no filters — broad delete rejected" };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = sb.from(table).delete();
      for (const [col, val] of Object.entries(filters)) q = q.eq(col, val);
      const { error } = await q;
      return { error: (error as { message?: string } | null)?.message ?? null };
    },
    async selectWhere(table, columns, filters) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = sb.from(table).select(columns);
      for (const [col, val] of Object.entries(filters)) q = q.eq(col, val);
      const { data, error } = await q;
      return {
        data: data as Record<string, unknown>[] | null,
        error: (error as { message?: string } | null)?.message ?? null,
      };
    },
    async rpc(fn, params) {
      const { data, error } = await sb.rpc(fn, params);
      return {
        data,
        error: (error as { message?: string } | null)?.message ?? null,
      };
    },
  };
}

// ── Partial teardown on setup failure ────────────────────────────────────────

type CreatedTracker = {
  userId?: string;
  tenantId?: string;
  salesSourceId?: string;
  mappingId?: string;
  adId?: string;
  trackingLinkId?: string;
  trackingSessionId?: string;
};

async function partialTeardown(db: AdminDb, c: CreatedTracker): Promise<void> {
  if (c.trackingSessionId && c.tenantId)
    await db.deleteWhere("tracking_sessions", { tenant_id: c.tenantId, id: c.trackingSessionId });
  if (c.trackingLinkId && c.tenantId)
    await db.deleteWhere("tracking_links", { tenant_id: c.tenantId, id: c.trackingLinkId });
  if (c.adId && c.tenantId)
    await db.deleteWhere("ads", { tenant_id: c.tenantId, id: c.adId });
  if (c.mappingId && c.tenantId)
    await db.deleteWhere("whatsapp_phone_number_mappings", {
      tenant_id: c.tenantId,
      id: c.mappingId,
    });
  if (c.salesSourceId && c.tenantId)
    await db.deleteWhere("sales_sources", { tenant_id: c.tenantId, id: c.salesSourceId });
  if (c.tenantId) {
    if (c.userId) {
      await db.deleteWhere("tenant_members", { tenant_id: c.tenantId, user_id: c.userId });
      await db.deleteWhere("users_profile", { tenant_id: c.tenantId, user_id: c.userId });
    }
    await db.deleteWhere("tenants", { id: c.tenantId });
  }
  if (c.userId) await db.deleteUser(c.userId);
}

// ── runSetup ──────────────────────────────────────────────────────────────────

export async function runSetup(db: AdminDb): Promise<SetupResult> {
  const c: CreatedTracker = {};
  let tenantId: string = randomUUID();
  const salesSourceId = randomUUID();
  const mappingId = randomUUID();
  const adId = randomUUID();
  const trackingLinkId = randomUUID();
  const trackingSessionId = randomUUID();
  const trackingLinkSlug = `oa-smoke-whatsapp-receipt-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  try {
    // Pre-check: abort if previous run left residue
    const existing = await db.selectWhere("whatsapp_phone_number_mappings", "id", {
      phone_number_id: SMOKE_PHONE_NUMBER_ID,
      status: "active",
    });
    if (existing.data && existing.data.length > 0) {
      return {
        ok: false,
        error: `pre-check: ${SMOKE_PHONE_NUMBER_ID} already active — run teardown first`,
        partialTeardownDone: false,
        residual: [],
      };
    }

    // Step 1: Auth user
    const userResult = await db.createUser(SMOKE_EMAIL);
    if ("error" in userResult) throw new Error(`auth.users: ${userResult.error}`);
    c.userId = userResult.userId;

    // Step 2: Tenant — the auth trigger (handle_new_user → create_tenant_for_user)
    // auto-creates a tenant with owner_id = user.id. Reuse it instead of inserting a new one.
    const tenantLookup = await db.selectWhere("tenants", "id", { owner_id: c.userId });
    if (tenantLookup.error) throw new Error(`tenants lookup: ${tenantLookup.error}`);
    const autoTenant = tenantLookup.data?.[0];
    if (autoTenant?.id) {
      tenantId = autoTenant.id as string;
      c.tenantId = tenantId;
      const tUpd = await db.upsert("tenants", {
        id: c.tenantId,
        name: SMOKE_TENANT_NAME,
        email: SMOKE_EMAIL,
        owner_id: c.userId,
      }, "id");
      if (tUpd.error) throw new Error(`tenants update: ${tUpd.error}`);
    } else {
      const tErr = await db.insert("tenants", {
        id: tenantId,
        name: SMOKE_TENANT_NAME,
        email: SMOKE_EMAIL,
        owner_id: c.userId,
        created_at: now,
      });
      if (tErr.error) throw new Error(`tenants: ${tErr.error}`);
      c.tenantId = tenantId;
    }

    // Step 3: users_profile
    const pErr = await db.upsert(
      "users_profile",
      {
        user_id: c.userId,
        email: SMOKE_EMAIL,
        full_name: "Smoke WhatsApp Receipt User",
        tenant_id: tenantId,
        created_at: now,
        updated_at: now,
      },
      "user_id"
    );
    if (pErr.error) throw new Error(`users_profile: ${pErr.error}`);

    // Step 4: tenant_members
    const mErr = await db.upsert(
      "tenant_members",
      { tenant_id: tenantId, user_id: c.userId, role: "owner", is_default: true },
      "tenant_id,user_id"
    );
    if (mErr.error) throw new Error(`tenant_members: ${mErr.error}`);

    // Step 5: sales_source
    const sErr = await db.insert("sales_sources", {
      id: salesSourceId,
      tenant_id: tenantId,
      name: "Smoke WhatsApp Receipt Source",
      source_type: "custom",
      provider: CONTROLLED_SMOKE_REQUIRED_PROVIDER,
      status: "active",
      auth_type: "bearer_token",
      token_lookup_key: `smoke_receipt_${salesSourceId.slice(0, 8)}`,
      secret_hash: "smoke_placeholder_not_a_real_secret",
      secret_alg: "hmac_sha256",
      created_at: now,
    });
    if (sErr.error) throw new Error(`sales_sources: ${sErr.error}`);
    c.salesSourceId = salesSourceId;

    // Step 6: whatsapp mapping
    const wErr = await db.insert("whatsapp_phone_number_mappings", {
      id: mappingId,
      tenant_id: tenantId,
      sales_source_id: salesSourceId,
      phone_number_id: SMOKE_PHONE_NUMBER_ID,
      business_account_id: SMOKE_BUSINESS_ACCOUNT_ID,
      status: "active",
    });
    if (wErr.error) throw new Error(`whatsapp_phone_number_mappings: ${wErr.error}`);
    c.mappingId = mappingId;

    // Step 7: Ad
    const aErr = await db.insert("ads", {
      id: adId,
      tenant_id: tenantId,
      name: "Smoke WhatsApp Receipt Ad",
      platform: "meta",
      destination_url: "https://example.com/smoke-placeholder",
      created_at: now,
    });
    if (aErr.error) throw new Error(`ads: ${aErr.error}`);
    c.adId = adId;

    // Step 8: Tracking link
    const lErr = await db.insert("tracking_links", {
      id: trackingLinkId,
      tenant_id: tenantId,
      name: "Smoke WhatsApp Receipt Link",
      slug: trackingLinkSlug,
      ref_code: trackingLinkSlug,
      channel: "whatsapp",
      destination_type: "whatsapp",
      active: true,
      created_at: now,
    });
    if (lErr.error) throw new Error(`tracking_links: ${lErr.error}`);
    c.trackingLinkId = trackingLinkId;

    // Step 9: Tracking session (ad_id FK to ads — NOT tracking_link_id)
    const ssErr = await db.insert("tracking_sessions", {
      id: trackingSessionId,
      tenant_id: tenantId,
      ad_id: adId,
      tracking_id: trackingSessionId,
      short_ref: SMOKE_SHORT_REF,
      expires_at: expiresAt,
      created_at: now,
    });
    if (ssErr.error) throw new Error(`tracking_sessions: ${ssErr.error}`);
    c.trackingSessionId = trackingSessionId;

    const manifest: SmokeFixturesManifest = {
      tenantId,
      userId: c.userId,
      salesSourceId,
      mappingId,
      adId,
      trackingLinkId,
      trackingSessionId,
      shortRef: SMOKE_SHORT_REF,
      trackingId: trackingSessionId,
      phoneNumberId: SMOKE_PHONE_NUMBER_ID,
      businessAccountId: SMOKE_BUSINESS_ACCOUNT_ID,
      trackingLinkSlug,
      externalOrderId: buildSmokeExternalOrderId(),
      createdAt: now,
      environment: "local",
      blockedReceiptWrite: true,
    };

    assertNoSecretsInManifest(manifest);
    return { ok: true, manifest };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const residual: string[] = [];
    try {
      await partialTeardown(db, c);
    } catch (te) {
      residual.push(te instanceof Error ? te.message : String(te));
    }
    return { ok: false, error: errMsg, partialTeardownDone: residual.length === 0, residual };
  }
}

// ── runTeardown ───────────────────────────────────────────────────────────────

export async function runTeardown(
  db: AdminDb,
  manifest: SmokeFixturesManifest
): Promise<TeardownResult> {
  const { tenantId, userId, salesSourceId, mappingId, adId, trackingLinkId, trackingSessionId, externalOrderId } =
    manifest;
  const stepsCompleted: string[] = [];
  const stepsFailed: string[] = [];

  async function step(name: string, fn: () => Promise<{ error: string | null }>) {
    const result = await fn().catch((e) => ({ error: String(e) }));
    if (result.error) stepsFailed.push(`${name}: ${result.error}`);
    else stepsCompleted.push(name);
  }

  // Step 1: Capture order id (read-only) — primary by order_id, fallback by external_order_id
  const { data: orderRowsPrimary } = await db.selectWhere("orders", "id", {
    tenant_id: tenantId,
    order_id: externalOrderId,
  });
  let capturedOrderId = (orderRowsPrimary?.[0] as { id?: string } | undefined)?.id ?? null;
  if (!capturedOrderId) {
    const { data: orderRowsFallback } = await db.selectWhere("orders", "id", {
      tenant_id: tenantId,
      external_order_id: externalOrderId,
    });
    capturedOrderId = (orderRowsFallback?.[0] as { id?: string } | undefined)?.id ?? null;
  }

  // Step 2: attribution_results (must precede orders FK)
  if (capturedOrderId) {
    await step("attribution_results", () =>
      db.deleteWhere("attribution_results", { tenant_id: tenantId, order_id: capturedOrderId })
    );
  } else {
    stepsCompleted.push("attribution_results_skipped_no_order");
  }

  // Step 3–5: receipt-created tables (may be absent)
  await step("orders", async () => {
    const r = await db.deleteWhere("orders", { tenant_id: tenantId, order_id: externalOrderId });
    if (r.error) return r;
    await db.deleteWhere("orders", { tenant_id: tenantId, external_order_id: externalOrderId });
    return { error: null };
  });
  await step("tracking_events", () =>
    db.deleteWhere("tracking_events", {
      tenant_id: tenantId,
      unique_external_id: externalOrderId,
    })
  );
  await step("decision_jobs", async () => {
    const result = await db.rpc("smoke_cleanup_decision_jobs", {
      p_tenant_id: tenantId,
      p_source_event_id: externalOrderId,
    });
    return { error: result.error };
  });

  // Step 6–9: fixture tables (reverse FK order)
  await step("tracking_sessions", () =>
    db.deleteWhere("tracking_sessions", { tenant_id: tenantId, id: trackingSessionId })
  );
  await step("tracking_links", () =>
    db.deleteWhere("tracking_links", { tenant_id: tenantId, id: trackingLinkId })
  );
  await step("ads", () =>
    db.deleteWhere("ads", { tenant_id: tenantId, id: adId })
  );
  await step("whatsapp_phone_number_mappings", () =>
    db.deleteWhere("whatsapp_phone_number_mappings", { tenant_id: tenantId, id: mappingId })
  );
  await step("sales_sources", () =>
    db.deleteWhere("sales_sources", { tenant_id: tenantId, id: salesSourceId })
  );

  // Step 10–12: tenant tables
  await step("tenant_members", () =>
    db.deleteWhere("tenant_members", { tenant_id: tenantId, user_id: userId })
  );
  await step("users_profile", () =>
    db.deleteWhere("users_profile", { tenant_id: tenantId, user_id: userId })
  );
  await step("tenants", () => db.deleteWhere("tenants", { id: tenantId }));

  // Step 13: Auth user (never touches whatsapp_inbound_events)
  await step("auth.users", () => db.deleteUser(userId));

  return { ok: stepsFailed.length === 0, stepsCompleted, stepsFailed };
}

// ── runVerifyZeroResidue ──────────────────────────────────────────────────────

export async function runVerifyZeroResidue(
  db: AdminDb,
  manifest: SmokeFixturesManifest
): Promise<ZeroResidueResult> {
  const { tenantId, trackingSessionId, mappingId, salesSourceId, adId, trackingLinkId, externalOrderId } = manifest;
  const residualTables: string[] = [];

  const checks = [
    // Receipt-generated tables
    { table: "tracking_events", filters: { tenant_id: tenantId, unique_external_id: externalOrderId } },
    { table: "orders", filters: { tenant_id: tenantId, order_id: externalOrderId } },
    // Fixture tables
    { table: "tracking_sessions", filters: { tenant_id: tenantId, id: trackingSessionId } },
    { table: "tracking_links", filters: { tenant_id: tenantId, id: trackingLinkId } },
    { table: "ads", filters: { tenant_id: tenantId, id: adId } },
    { table: "whatsapp_phone_number_mappings", filters: { tenant_id: tenantId, id: mappingId } },
    { table: "sales_sources", filters: { tenant_id: tenantId, id: salesSourceId } },
    { table: "tenants", filters: { id: tenantId } },
  ] as const;

  for (const { table, filters } of checks) {
    const { data } = await db.selectWhere(table, "id", { ...filters });
    if (data && data.length > 0) residualTables.push(table);
  }

  // decision_jobs: use restricted RPC (prefix-guarded, cleans any residual + reports count)
  const djResult = await db.rpc("smoke_cleanup_decision_jobs", {
    p_tenant_id: tenantId,
    p_source_event_id: externalOrderId,
  });
  const djData = djResult.data as { deleted?: number; remaining?: number } | null;
  if (djResult.error || (djData && (djData.deleted ?? 0) > 0)) {
    residualTables.push("internal.decision_jobs");
  }

  return { clean: residualTables.length === 0, residualTables };
}

// ── CLI main ──────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const mode = process.argv[2];

  if (mode === "--dry-run") {
    const plan = buildFixturesPlan();
    process.stdout.write(JSON.stringify({ mode: "dry-run", ...plan }, null, 2) + "\n");
    process.exit(0);
  }

  if (!mode || !["--setup", "--teardown", "--verify-zero-residue"].includes(mode)) {
    console.error("Usage: --dry-run | --setup | --teardown | --verify-zero-residue");
    process.exit(1);
  }

  const envCheck = checkEnvironment();
  if (!envCheck.ok) {
    console.error(JSON.stringify({ status: "ABORTED", reason: envCheck.reason, env: envCheck.env }, null, 2));
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!url || !key) {
    console.error(JSON.stringify({ status: "ABORTED", reason: "missing SUPABASE env vars" }, null, 2));
    process.exit(1);
  }

  const db = createAdminDb(url, key);

  if (mode === "--setup") {
    const result = await runSetup(db);
    if (!result.ok) {
      console.error(JSON.stringify({ status: "SETUP_FAILED", error: result.error, residual: result.residual }, null, 2));
      process.exit(1);
    }
    mkdirSync("tmp", { recursive: true });
    writeFileSync(MANIFEST_PATH, JSON.stringify(result.manifest, null, 2), "utf8");
    console.log(JSON.stringify({ status: "SETUP_DONE", manifestPath: MANIFEST_PATH }, null, 2));
    process.exit(0);
  }

  if (!existsSync(MANIFEST_PATH)) {
    console.error(JSON.stringify({ status: "ABORTED", reason: `manifest not found: ${MANIFEST_PATH}` }, null, 2));
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as SmokeFixturesManifest;

  if (mode === "--teardown") {
    const result = await runTeardown(db, manifest);
    console.log(JSON.stringify({ status: result.ok ? "TEARDOWN_DONE" : "TEARDOWN_PARTIAL", ...result }, null, 2));
    process.exit(result.ok ? 0 : 1);
  }

  if (mode === "--verify-zero-residue") {
    const result = await runVerifyZeroResidue(db, manifest);
    console.log(JSON.stringify({ status: result.clean ? "ZERO_RESIDUE" : "RESIDUE_FOUND", ...result }, null, 2));
    process.exit(result.clean ? 0 : 1);
  }
}

const sf = process.argv[1] ?? "";
if (
  sf.endsWith("setup-whatsapp-receipt-smoke-fixtures.ts") ||
  sf.endsWith("setup-whatsapp-receipt-smoke-fixtures.js")
) {
  void main().catch((err) => {
    console.error("FATAL:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
