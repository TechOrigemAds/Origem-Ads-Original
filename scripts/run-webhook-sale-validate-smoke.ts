import path from "node:path";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "NOT_EXECUTED";
type Check = {
  key: string;
  status: CheckStatus;
  details: Record<string, unknown>;
};

type Actor = {
  tenantId: string;
  userId: string;
  email: string;
  bearer: string;
};

type Seed = {
  tenantId: string;
  adId: string;
};

const APP_ORIGIN = readEnv("APP_ORIGIN") || readEnv("SMOKE_APP_URL");
const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
const ANON_KEY =
  readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
const VERCEL_AUTOMATION_BYPASS_SECRET = readEnv("VERCEL_AUTOMATION_BYPASS_SECRET");

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function nowIso(): string {
  return new Date().toISOString();
}

async function parseJsonSafe(response: Response): Promise<Record<string, unknown> | null> {
  return (await response.json().catch(() => null)) as Record<string, unknown> | null;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 30000
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = new Headers();
    if (VERCEL_AUTOMATION_BYPASS_SECRET) {
      headers.set("x-vercel-protection-bypass", VERCEL_AUTOMATION_BYPASS_SECRET);
    }
    if (options.headers) {
      const incoming = new Headers(options.headers);
      incoming.forEach((value, key) => headers.set(key, value));
    }
    return await fetch(url, { ...options, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function createSmokeCredentials() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    email: `smoke.webhook.validate.${suffix}@origemads.local`,
    password: `Tmp!${Date.now()}Aa`,
  };
}

async function ensureTenantForUser(
  admin: SupabaseClient,
  userId: string,
  email: string
): Promise<string> {
  const existing = await admin
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();
  if (existing.error) throw new Error(`resolve tenant failed: ${existing.error.message}`);
  if (existing.data?.id) return existing.data.id as string;

  const tenantId = randomUUID();
  const inserted = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Webhook Validate",
    email,
    owner_id: userId,
    created_at: nowIso(),
  });
  if (inserted.error) throw new Error(`create tenant failed: ${inserted.error.message}`);
  return tenantId;
}

async function bindUserToTenant(
  admin: SupabaseClient,
  params: { userId: string; tenantId: string; email: string }
) {
  const timestamp = nowIso();
  const profile = await admin.from("users_profile").upsert(
    {
      user_id: params.userId,
      email: params.email,
      full_name: "Smoke Webhook Validate User",
      tenant_id: params.tenantId,
      created_at: timestamp,
      updated_at: timestamp,
    },
    { onConflict: "user_id" }
  );
  if (profile.error) throw new Error(`users_profile upsert failed: ${profile.error.message}`);

  const member = await admin.from("tenant_members").upsert(
    {
      tenant_id: params.tenantId,
      user_id: params.userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );
  if (member.error) throw new Error(`tenant_members upsert failed: ${member.error.message}`);
}

async function createActor(admin: SupabaseClient, anon: SupabaseClient): Promise<Actor> {
  const credentials = createSmokeCredentials();
  const createdUser = await admin.auth.admin.createUser({
    email: credentials.email,
    password: credentials.password,
    email_confirm: true,
  });
  if (createdUser.error || !createdUser.data.user?.id) {
    throw new Error(`create smoke user failed: ${createdUser.error?.message || "missing user id"}`);
  }
  const userId = createdUser.data.user.id;
  const tenantId = await ensureTenantForUser(admin, userId, credentials.email);
  await bindUserToTenant(admin, { userId, tenantId, email: credentials.email });
  const login = await anon.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });
  if (login.error || !login.data.session?.access_token) {
    throw new Error(`smoke auth login failed: ${login.error?.message || "missing session token"}`);
  }
  return { tenantId, userId, email: credentials.email, bearer: login.data.session.access_token };
}

async function seedBaseData(admin: SupabaseClient, tenantId: string): Promise<Seed> {
  const adId = randomUUID();
  const now = nowIso();
  const adResult = await admin
    .from("ads")
    .upsert(
      {
        id: adId,
        tenant_id: tenantId,
        name: "Smoke Webhook Validate Ad",
        destination_url: "https://example.com/webhook-validate-smoke",
        ad_spend: 50,
        platform: "meta",
        created_at: now,
      },
      { onConflict: "id" }
    )
    .select("id")
    .single();
  if (adResult.error) throw new Error(`seed ads failed: ${adResult.error.message}`);
  return { tenantId, adId };
}

function extractTrackingIdFromLocation(location: string | null): string | null {
  if (!location) return null;
  try {
    const parsed = new URL(location);
    const trackingId = parsed.searchParams.get("tracking_id");
    return trackingId?.trim() || null;
  } catch {
    return null;
  }
}

async function createRealTrackingId(seed: Seed): Promise<string> {
  const response = await fetchWithTimeout(
    `${APP_ORIGIN}/api/track/${seed.adId}?utm_source=smoke&utm_campaign=webhook-validate`,
    { method: "GET", redirect: "manual" },
    20000
  );
  const trackingId = extractTrackingIdFromLocation(response.headers.get("location"));
  if (!trackingId) {
    throw new Error(`expected tracking_id in redirect location; status=${response.status}`);
  }
  return trackingId;
}

async function createSalesSource(
  bearer: string,
  name: string
): Promise<{ sourceId: string; token: string }> {
  const response = await fetchWithTimeout(`${APP_ORIGIN}/api/sales-sources`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${bearer}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      source_type: "custom",
      provider: "custom",
      name,
    }),
  });
  const payload = await parseJsonSafe(response);
  const sourceId =
    payload?.item &&
    typeof payload.item === "object" &&
    typeof (payload.item as Record<string, unknown>).id === "string"
      ? ((payload.item as Record<string, unknown>).id as string)
      : null;
  const token = typeof payload?.secret === "string" ? payload.secret : null;
  if (response.status !== 201 || !sourceId || !token) {
    throw new Error(`create sales source failed: status=${response.status}`);
  }
  return { sourceId, token };
}

async function updateSalesSourceStatus(
  admin: SupabaseClient,
  params: { sourceId: string; status: "inactive" | "revoked" }
) {
  const updated = await admin
    .from("sales_sources")
    .update({ status: params.status })
    .eq("id", params.sourceId);
  if (updated.error) throw new Error(`update sales source status failed: ${updated.error.message}`);
}

async function countRows(
  admin: SupabaseClient,
  table: "tracking_events" | "orders",
  tenantId: string
): Promise<number> {
  const result = await admin
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  if (result.error) throw new Error(`${table} count failed: ${result.error.message}`);
  return result.count ?? 0;
}

async function callValidateEndpoint(params: {
  token: string;
  body: Record<string, unknown>;
}): Promise<{ status: number; payload: Record<string, unknown> | null }> {
  const response = await fetchWithTimeout(`${APP_ORIGIN}/api/webhooks/sale/validate?provider=custom`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-origem-source-token": params.token,
    },
    body: JSON.stringify(params.body),
  });
  return { status: response.status, payload: await parseJsonSafe(response) };
}

function pushCheck(
  checks: Check[],
  key: string,
  ok: boolean,
  details: Record<string, unknown>
) {
  checks.push({ key, status: ok ? "PASS" : "FAIL", details });
}

async function run() {
  const checks: Check[] = [];
  const missingCritical: string[] = [];
  if (!APP_ORIGIN) missingCritical.push("APP_ORIGIN or SMOKE_APP_URL");
  if (!SUPABASE_URL) missingCritical.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!ANON_KEY) {
    missingCritical.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!SERVICE_ROLE_KEY) missingCritical.push("SUPABASE_SERVICE_ROLE_KEY");

  if (missingCritical.length > 0) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          checks: [
            {
              key: "missing_critical_env",
              status: "NOT_EXECUTED",
              details: { missing_env: missingCritical },
            },
          ],
        },
        null,
        2
      )
    );
    process.exit(1);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY) as SupabaseClient;
  const anon = createClient(SUPABASE_URL, ANON_KEY) as SupabaseClient;

  const actorA = await createActor(admin, anon);
  const seedA = await seedBaseData(admin, actorA.tenantId);
  const trackingIdA = await createRealTrackingId(seedA);
  const sourceA = await createSalesSource(actorA.bearer, `Validate Source A ${Date.now()}`);

  const actorB = await createActor(admin, anon);
  const seedB = await seedBaseData(admin, actorB.tenantId);
  const trackingIdB = await createRealTrackingId(seedB);

  const baseBody = {
    tracking_id: `trk:${trackingIdA}`,
    external_order_id: `validate-${Date.now()}`,
    revenue: 1.0,
    currency: "BRL",
  };

  const rowsBeforeA = {
    trackingEvents: await countRows(admin, "tracking_events", actorA.tenantId),
    orders: await countRows(admin, "orders", actorA.tenantId),
  };
  const rowsBeforeB = {
    trackingEvents: await countRows(admin, "tracking_events", actorB.tenantId),
    orders: await countRows(admin, "orders", actorB.tenantId),
  };

  const validResponse = await callValidateEndpoint({
    token: sourceA.token,
    body: { ...baseBody, tenant_id: actorB.tenantId },
  });

  const rowsAfterA = {
    trackingEvents: await countRows(admin, "tracking_events", actorA.tenantId),
    orders: await countRows(admin, "orders", actorA.tenantId),
  };

  pushCheck(
    checks,
    "valid_payload_returns_200",
    validResponse.status === 200 &&
      validResponse.payload?.ok === true &&
      validResponse.payload?.valid === true &&
      validResponse.payload?.tenant_matched === true,
    { status: validResponse.status, payload: validResponse.payload }
  );
  pushCheck(
    checks,
    "tenant_id_client_ignored",
    validResponse.status === 200,
    { sent_tenant_id: actorB.tenantId, status: validResponse.status }
  );
  pushCheck(
    checks,
    "zero_writes_after_valid_call",
    rowsBeforeA.trackingEvents === rowsAfterA.trackingEvents &&
      rowsBeforeA.orders === rowsAfterA.orders,
    {
      tracking_events_before: rowsBeforeA.trackingEvents,
      tracking_events_after: rowsAfterA.trackingEvents,
      orders_before: rowsBeforeA.orders,
      orders_after: rowsAfterA.orders,
    }
  );

  const invalidTokenBefore = {
    trackingEvents: await countRows(admin, "tracking_events", actorA.tenantId),
    orders: await countRows(admin, "orders", actorA.tenantId),
  };
  const invalidToken = await callValidateEndpoint({
    token: `${sourceA.token}invalid`,
    body: baseBody,
  });
  const invalidTokenAfter = {
    trackingEvents: await countRows(admin, "tracking_events", actorA.tenantId),
    orders: await countRows(admin, "orders", actorA.tenantId),
  };
  pushCheck(checks, "invalid_token_returns_401", invalidToken.status === 401, { status: invalidToken.status });
  pushCheck(
    checks,
    "zero_writes_after_invalid_token",
    invalidTokenBefore.trackingEvents === invalidTokenAfter.trackingEvents &&
      invalidTokenBefore.orders === invalidTokenAfter.orders,
    {
      tracking_events_before: invalidTokenBefore.trackingEvents,
      tracking_events_after: invalidTokenAfter.trackingEvents,
      orders_before: invalidTokenBefore.orders,
      orders_after: invalidTokenAfter.orders,
    }
  );

  const missingTracking = await callValidateEndpoint({
    token: sourceA.token,
    body: {
      external_order_id: `validate-missing-${Date.now()}`,
      revenue: 1.0,
      currency: "BRL",
    },
  });
  pushCheck(checks, "missing_tracking_id_returns_400", missingTracking.status === 400, { status: missingTracking.status });

  const nonexistent = await callValidateEndpoint({
    token: sourceA.token,
    body: {
      tracking_id: randomUUID(),
      external_order_id: `validate-not-found-${Date.now()}`,
      revenue: 1.0,
      currency: "BRL",
    },
  });
  pushCheck(checks, "tracking_id_not_found_controlled_error", nonexistent.status === 404, { status: nonexistent.status });

  const mismatch = await callValidateEndpoint({
    token: sourceA.token,
    body: {
      tracking_id: trackingIdB,
      external_order_id: `validate-mismatch-${Date.now()}`,
      revenue: 1.0,
      currency: "BRL",
    },
  });
  pushCheck(checks, "tenant_mismatch_returns_403", mismatch.status === 403, { status: mismatch.status });

  const inactiveSource = await createSalesSource(actorA.bearer, `Validate Source Inactive ${Date.now()}`);
  await updateSalesSourceStatus(admin, { sourceId: inactiveSource.sourceId, status: "inactive" });
  const inactive = await callValidateEndpoint({
    token: inactiveSource.token,
    body: baseBody,
  });
  pushCheck(checks, "source_inactive_returns_403", inactive.status === 403, { status: inactive.status });

  const revokedSource = await createSalesSource(actorA.bearer, `Validate Source Revoked ${Date.now()}`);
  await updateSalesSourceStatus(admin, { sourceId: revokedSource.sourceId, status: "revoked" });
  const revoked = await callValidateEndpoint({
    token: revokedSource.token,
    body: baseBody,
  });
  pushCheck(checks, "source_revoked_returns_403", revoked.status === 403, { status: revoked.status });

  const finalRowsA = {
    trackingEvents: await countRows(admin, "tracking_events", actorA.tenantId),
    orders: await countRows(admin, "orders", actorA.tenantId),
  };
  const finalRowsB = {
    trackingEvents: await countRows(admin, "tracking_events", actorB.tenantId),
    orders: await countRows(admin, "orders", actorB.tenantId),
  };
  pushCheck(
    checks,
    "zero_writes_canonical_total",
    rowsBeforeA.trackingEvents === finalRowsA.trackingEvents &&
      rowsBeforeA.orders === finalRowsA.orders &&
      rowsBeforeB.trackingEvents === finalRowsB.trackingEvents &&
      rowsBeforeB.orders === finalRowsB.orders,
    {
      actor_a_before: rowsBeforeA,
      actor_a_after: finalRowsA,
      actor_b_before: rowsBeforeB,
      actor_b_after: finalRowsB,
    }
  );

  const failures = checks.filter((check) => check.status !== "PASS");
  const report = {
    ok: failures.length === 0,
    checks,
    totals: {
      PASS: checks.filter((check) => check.status === "PASS").length,
      FAIL: checks.filter((check) => check.status === "FAIL").length,
      NOT_EXECUTED: checks.filter((check) => check.status === "NOT_EXECUTED").length,
    },
    context: {
      app_origin: APP_ORIGIN,
      tenant_a: actorA.tenantId,
      tenant_b: actorB.tenantId,
      tracking_id_a: trackingIdA,
      tracking_id_b: trackingIdB,
    },
  };

  console.log(JSON.stringify(report, null, 2));
  console.log(
    `WEBHOOK_SALE_VALIDATE_SMOKE_SUMMARY PASS=${report.totals.PASS} FAIL=${report.totals.FAIL} NOT_EXECUTED=${report.totals.NOT_EXECUTED}`
  );

  if (failures.length > 0) {
    process.exit(1);
  }
}

run().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : "unknown_error",
      },
      null,
      2
    )
  );
  process.exit(1);
});
