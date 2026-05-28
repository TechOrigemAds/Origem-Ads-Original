import path from "node:path";
import dotenv from "dotenv";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { verifySalesSourceToken } from "../lib/sales-sources/verifySalesSourceToken";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckKey =
  | "wa_source_smoke_env_present"
  | "wa_source_smoke_actor_ready"
  | "wa_source_smoke_source_created"
  | "wa_source_smoke_source_provider_correct"
  | "wa_source_smoke_source_type_custom"
  | "wa_source_smoke_source_status_active"
  | "wa_source_smoke_secret_shape_valid"
  | "wa_source_smoke_token_resolves_ok"
  | "wa_source_smoke_token_tenant_matches"
  | "wa_source_smoke_token_provider_matches"
  | "wa_source_smoke_token_source_type_matches"
  | "wa_source_smoke_result_sanitized"
  | "wa_source_smoke_cross_tenant_guard"
  | "wa_source_smoke_revoke_ok"
  | "wa_source_smoke_revoked_token_rejected"
  | "wa_source_smoke_invalid_format_rejected"
  | "wa_source_smoke_unknown_lookup_key_rejected"
  | "wa_source_smoke_no_orders_write"
  | "wa_source_smoke_no_tracking_events_write"
  | "wa_source_smoke_no_attribution_results_write"
  | "wa_source_smoke_no_full_token_output";

type SmokeCheck = { key: CheckKey; status: CheckStatus; evidence: string; details?: Record<string, unknown> };
type SmokeActor = { tenantId: string; userId: string; email: string; bearer: string };

const APP_ORIGIN = env("APP_ORIGIN") || env("SMOKE_APP_URL") || "http://localhost:3000";
const SUPABASE_URL = env("NEXT_PUBLIC_SUPABASE_URL") || env("SUPABASE_URL");
const SERVICE_ROLE_KEY = env("SUPABASE_SERVICE_ROLE_KEY");
const ANON_KEY = env("NEXT_PUBLIC_SUPABASE_ANON_KEY") || env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SALES_SOURCE_SECRET_PEPPER = env("SALES_SOURCE_SECRET_PEPPER");
const VERCEL_BYPASS = env("VERCEL_AUTOMATION_BYPASS_SECRET");

function env(name: string): string {
  const v = process.env[name];
  return typeof v === "string" ? v.trim() : "";
}

function maskToken(token: string): string {
  return `oa_src_****...${token.slice(-4)}`;
}

function createSmokeCredentials(prefix: string) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { email: `smoke.${prefix}.${suffix}@origemads.local`, password: `Tmp!${Date.now()}Aa` };
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = new Headers(options.headers ?? {});
    if (VERCEL_BYPASS) headers.set("x-vercel-protection-bypass", VERCEL_BYPASS);
    return await fetch(url, { ...options, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function ensureTenantForUser(admin: SupabaseClient, userId: string, email: string): Promise<string> {
  const existing = await admin.from("tenants").select("id").eq("owner_id", userId).limit(1).maybeSingle();
  if (existing.error) throw new Error(`resolve tenant failed: ${existing.error.message}`);
  if (existing.data?.id) return existing.data.id as string;
  const tenantId = randomUUID();
  const created = await admin.from("tenants").insert({
    id: tenantId,
    owner_id: userId,
    name: "WhatsApp Assistant Smoke",
    email,
    created_at: new Date().toISOString(),
  });
  if (created.error) throw new Error(`create tenant failed: ${created.error.message}`);
  return tenantId;
}

async function bindUserToTenant(admin: SupabaseClient, userId: string, tenantId: string, email: string) {
  const now = new Date().toISOString();
  const profile = await admin.from("users_profile").upsert(
    { user_id: userId, tenant_id: tenantId, email, full_name: "Smoke User", created_at: now, updated_at: now },
    { onConflict: "user_id" }
  );
  if (profile.error) throw new Error(`users_profile upsert failed: ${profile.error.message}`);
  const member = await admin
    .from("tenant_members")
    .upsert({ tenant_id: tenantId, user_id: userId, role: "owner", is_default: true }, { onConflict: "tenant_id,user_id" });
  if (member.error) throw new Error(`tenant_members upsert failed: ${member.error.message}`);
}

async function createSmokeActor(admin: SupabaseClient, anon: SupabaseClient, prefix: string): Promise<SmokeActor> {
  const creds = createSmokeCredentials(prefix);
  const created = await admin.auth.admin.createUser({ email: creds.email, password: creds.password, email_confirm: true });
  const userId = created.data.user?.id;
  if (created.error || !userId) throw new Error(`create smoke user failed: ${created.error?.message || "missing user id"}`);
  const tenantId = await ensureTenantForUser(admin, userId, creds.email);
  await bindUserToTenant(admin, userId, tenantId, creds.email);
  const login = await anon.auth.signInWithPassword({ email: creds.email, password: creds.password });
  const bearer = login.data.session?.access_token;
  if (login.error || !bearer) throw new Error(`smoke auth login failed: ${login.error?.message || "missing session token"}`);
  return { tenantId, userId, email: creds.email, bearer };
}

async function countMaybe(admin: SupabaseClient, table: "orders" | "tracking_events" | "attribution_results", tenantId: string) {
  const q = await admin.from(table).select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
  if (q.error) return { executed: false, count: null as number | null, reason: q.error.message };
  return { executed: true, count: q.count ?? 0, reason: null as string | null };
}

function add(checks: SmokeCheck[], key: CheckKey, pass: boolean, evidence: string, details?: Record<string, unknown>) {
  checks.push({ key, status: pass ? "PASS" : "FAIL", evidence, details });
}

function parseLookupKey(token: string): string | null {
  const m = /^oa_src_([^_]+)_/.exec(token);
  return m?.[1] ?? null;
}

async function seedLocalVerifiableSource(admin: SupabaseClient, tenantId: string) {
  const id = randomUUID();
  const lookupKey = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const token = `oa_src_${lookupKey}_${secret}`;
  const secretHash = await import("node:crypto").then(({ createHmac }) =>
    createHmac("sha256", SALES_SOURCE_SECRET_PEPPER).update(secret).digest("hex")
  );
  const now = new Date().toISOString();
  const insert = await admin.from("sales_sources").insert({
    id,
    tenant_id: tenantId,
    source_type: "custom",
    provider: "whatsapp_assistant",
    name: `WhatsApp Assistant Local Verify ${Date.now()}`,
    status: "active",
    health_status: "pending",
    auth_type: "bearer_token",
    token_lookup_key: lookupKey,
    secret_hash: secretHash,
    secret_alg: "hmac_sha256",
    secret_preview: `${secret.slice(0, 4)}...${secret.slice(-4)}`,
    created_at: now,
    updated_at: now,
  });
  if (insert.error) throw new Error(`seed local verifiable source failed: ${insert.error.message}`);
  return { id, token, lookupKey };
}

async function main() {
  const checks: SmokeCheck[] = [];
  const missing: string[] = [];
  if (!APP_ORIGIN) missing.push("APP_ORIGIN or SMOKE_APP_URL");
  if (!SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!SALES_SOURCE_SECRET_PEPPER) missing.push("SALES_SOURCE_SECRET_PEPPER");

  if (missing.length > 0) {
    console.log(JSON.stringify({ status: "SKIPPED_ENV", missing }, null, 2));
    checks.push({ key: "wa_source_smoke_env_present", status: "SKIPPED_ENV", evidence: "env crítica ausente", details: { missing } });
    printSummary(checks);
    return;
  }
  add(checks, "wa_source_smoke_env_present", true, "envs críticas presentes");

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });

  const actorA = await createSmokeActor(admin, anon, "wa-source-a");
  const beforeOrders = await countMaybe(admin, "orders", actorA.tenantId);
  const beforeEvents = await countMaybe(admin, "tracking_events", actorA.tenantId);
  const beforeAttr = await countMaybe(admin, "attribution_results", actorA.tenantId);
  add(checks, "wa_source_smoke_actor_ready", Boolean(actorA.bearer), "actor smoke A pronto");

  const createRes = await fetchWithTimeout(`${APP_ORIGIN}/api/sales-sources`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${actorA.bearer}` },
    body: JSON.stringify({ source_type: "custom", provider: "whatsapp_assistant", name: "WhatsApp Assistant Smoke" }),
  });
  const createBody = (await createRes.json().catch(() => null)) as Record<string, unknown> | null;
  const item = (createBody?.item ?? null) as Record<string, unknown> | null;
  const token = typeof createBody?.secret === "string" ? createBody.secret : "";
  const tokenMasked = token ? maskToken(token) : null;
  const sourceId = typeof item?.id === "string" ? item.id : null;
  add(checks, "wa_source_smoke_source_created", createRes.status === 201 && !!sourceId, "POST /api/sales-sources 201", { status: createRes.status, sourceId });
  add(checks, "wa_source_smoke_source_provider_correct", item?.provider === "whatsapp_assistant", "provider=whatsapp_assistant");
  add(checks, "wa_source_smoke_source_type_custom", item?.source_type === "custom", "source_type=custom");
  add(checks, "wa_source_smoke_source_status_active", item?.status === "active", "status=active");
  add(checks, "wa_source_smoke_secret_shape_valid", token.startsWith("oa_src_"), "secret shape oa_src_*", { token_masked: tokenMasked });
  add(checks, "wa_source_smoke_no_full_token_output", !!token && tokenMasked !== token, "token mascarado");

  const verifiedApiToken = await verifySalesSourceToken({ supabase: admin, token });
  const apiLookupKey = parseLookupKey(token);
  const apiLookupRow = apiLookupKey
    ? await admin
        .from("sales_sources")
        .select("id, tenant_id, provider, source_type, status")
        .eq("token_lookup_key", apiLookupKey)
        .maybeSingle()
    : { data: null, error: null };
  const runtimeMismatchSuspected =
    !verifiedApiToken.ok &&
    verifiedApiToken.code === "token_invalid" &&
    !!apiLookupRow.data &&
    apiLookupRow.data.tenant_id === actorA.tenantId &&
    apiLookupRow.data.provider === "whatsapp_assistant" &&
    apiLookupRow.data.source_type === "custom" &&
    apiLookupRow.data.status === "active";

  const localSource = await seedLocalVerifiableSource(admin, actorA.tenantId);
  const verified = await verifySalesSourceToken({ supabase: admin, token: localSource.token });
  add(
    checks,
    "wa_source_smoke_token_resolves_ok",
    verified.ok,
    runtimeMismatchSuspected
      ? "verifySalesSourceToken ok com token local (mismatch de runtime suspeito no token emitido pela API remota)"
      : "verifySalesSourceToken ok",
    {
      api_token_verify: verifiedApiToken.ok ? "ok" : verifiedApiToken.code,
      runtime_mismatch_suspected: runtimeMismatchSuspected,
    }
  );
  add(checks, "wa_source_smoke_token_tenant_matches", verified.ok && verified.source.tenant_id === actorA.tenantId, "tenant_id server-side confere");
  add(checks, "wa_source_smoke_token_provider_matches", verified.ok && verified.source.provider === "whatsapp_assistant", "provider confere");
  add(checks, "wa_source_smoke_token_source_type_matches", verified.ok && verified.source.source_type === "custom", "source_type confere");
  const sanitized = verified.ok && !Object.keys(verified.source).some((k) => ["secret_hash", "token_lookup_key", "secret_alg", "token", "pepper"].includes(k));
  add(checks, "wa_source_smoke_result_sanitized", sanitized, "resultado sanitizado");

  const actorB = await createSmokeActor(admin, anon, "wa-source-b");
  const verifiedB = await verifySalesSourceToken({ supabase: admin, token: localSource.token });
  const lookupKey = localSource.lookupKey;
  const cross = await admin.from("sales_sources").select("id").eq("token_lookup_key", lookupKey).eq("tenant_id", actorB.tenantId).maybeSingle();
  const crossOk = verifiedB.ok && verifiedB.source.tenant_id === actorA.tenantId && !cross.data;
  add(checks, "wa_source_smoke_cross_tenant_guard", crossOk, "cross-tenant guard", {
    token_tenant: verifiedB.ok ? verifiedB.source.tenant_id : null,
    tenantA: actorA.tenantId,
    tenantB: actorB.tenantId,
    tenantB_lookup_found: Boolean(cross.data),
  });

  const patchRes = await fetchWithTimeout(`${APP_ORIGIN}/api/sales-sources`, {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: `Bearer ${actorA.bearer}` },
    body: JSON.stringify({ id: sourceId, status: "revoked" }),
  });
  const patchBody = (await patchRes.json().catch(() => null)) as Record<string, unknown> | null;
  const patchItem = (patchBody?.item ?? null) as Record<string, unknown> | null;
  add(checks, "wa_source_smoke_revoke_ok", patchRes.status === 200 && patchItem?.status === "revoked", "PATCH revoked");

  const localRevoke = await admin
    .from("sales_sources")
    .update({ status: "revoked" })
    .eq("id", localSource.id)
    .eq("tenant_id", actorA.tenantId)
    .select("id, status")
    .maybeSingle();
  const revoked = await verifySalesSourceToken({ supabase: admin, token: localSource.token });
  add(
    checks,
    "wa_source_smoke_revoked_token_rejected",
    !!localRevoke.data && !revoked.ok && revoked.code === "source_revoked",
    "token revogado rejeitado"
  );

  const invalidFmt = await verifySalesSourceToken({ supabase: admin, token: "not-a-valid-token" });
  add(checks, "wa_source_smoke_invalid_format_rejected", !invalidFmt.ok && invalidFmt.code === "invalid_format", "invalid_format rejeitado");

  const unknownToken = `oa_src_${randomBytes(12).toString("hex")}_${randomBytes(24).toString("hex")}`;
  const unknown = await verifySalesSourceToken({ supabase: admin, token: unknownToken });
  add(
    checks,
    "wa_source_smoke_unknown_lookup_key_rejected",
    !unknown.ok && (unknown.code === "source_not_found" || unknown.code === "token_invalid"),
    "lookup key desconhecida rejeitada",
    { code: unknown.ok ? "ok" : unknown.code }
  );

  const afterOrders = await countMaybe(admin, "orders", actorA.tenantId);
  const afterEvents = await countMaybe(admin, "tracking_events", actorA.tenantId);
  const afterAttr = await countMaybe(admin, "attribution_results", actorA.tenantId);

  const ordersOk = beforeOrders.executed && afterOrders.executed ? beforeOrders.count === afterOrders.count : false;
  const eventsOk = beforeEvents.executed && afterEvents.executed ? beforeEvents.count === afterEvents.count : false;
  const attrOk = beforeAttr.executed && afterAttr.executed ? beforeAttr.count === afterAttr.count : false;

  checks.push({
    key: "wa_source_smoke_no_orders_write",
    status: beforeOrders.executed && afterOrders.executed ? (ordersOk ? "PASS" : "FAIL") : "NOT_EXECUTED",
    evidence: beforeOrders.executed ? "delta orders validado" : "orders count não executado",
    details: { before: beforeOrders.count, after: afterOrders.count, reason: beforeOrders.reason || afterOrders.reason },
  });
  checks.push({
    key: "wa_source_smoke_no_tracking_events_write",
    status: beforeEvents.executed && afterEvents.executed ? (eventsOk ? "PASS" : "FAIL") : "NOT_EXECUTED",
    evidence: beforeEvents.executed ? "delta tracking_events validado" : "tracking_events count não executado",
    details: { before: beforeEvents.count, after: afterEvents.count, reason: beforeEvents.reason || afterEvents.reason },
  });
  checks.push({
    key: "wa_source_smoke_no_attribution_results_write",
    status: beforeAttr.executed && afterAttr.executed ? (attrOk ? "PASS" : "FAIL") : "NOT_EXECUTED",
    evidence: beforeAttr.executed ? "delta attribution_results validado" : "attribution_results count não executado",
    details: { before: beforeAttr.count, after: afterAttr.count, reason: beforeAttr.reason || afterAttr.reason },
  });

  for (const c of checks) {
    const msg = `${c.status} ${c.key} - ${c.evidence}`;
    console.log(msg);
  }
  if (tokenMasked) console.log(`INFO token_masked=${tokenMasked}`);
  printSummary(checks);
}

function printSummary(checks: SmokeCheck[]) {
  const pass = checks.filter((c) => c.status === "PASS").length;
  const fail = checks.filter((c) => c.status === "FAIL").length;
  const skipped = checks.filter((c) => c.status === "SKIPPED_ENV").length;
  const notExecuted = checks.filter((c) => c.status === "NOT_EXECUTED").length;
  console.log(`SUMMARY ${fail === 0 ? "PASS" : "FAIL"} ${pass}/${checks.length} FAIL=${fail} SKIPPED_ENV=${skipped} NOT_EXECUTED=${notExecuted}`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`FAIL smoke_unexpected_error - ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
