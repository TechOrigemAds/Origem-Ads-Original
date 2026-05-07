import path from "node:path";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckSeverity = "INFO" | "WARNING" | "BLOQUEADOR_CRITICO";

type SmokeCheckKey =
  | "get_unauth_rejected"
  | "post_unauth_rejected_no_insert"
  | "post_auth_valid_created_sanitized"
  | "get_auth_lists_created_sanitized"
  | "post_tenant_poison_rejected"
  | "patch_inactive_ok"
  | "patch_revoked_ok"
  | "patch_active_rejected"
  | "patch_tenant_poison_rejected"
  | "patch_not_found_404";

type SmokeCheck = {
  key: SmokeCheckKey;
  status: CheckStatus;
  severity: CheckSeverity;
  evidence: string;
  details: Record<string, unknown>;
};

type SmokeActor = {
  tenantId: string;
  userId: string;
  email: string;
  bearer: string;
};

type HttpResult = {
  status: number;
  payload: Record<string, unknown> | null;
  redirected: boolean;
  location: string | null;
};

const APP_ORIGIN = readEnv("APP_ORIGIN") || readEnv("SMOKE_APP_URL") || "http://localhost:3000";
const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
const ANON_KEY =
  readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
const SALES_SOURCE_SECRET_PEPPER = readEnv("SALES_SOURCE_SECRET_PEPPER");
const VERCEL_AUTOMATION_BYPASS_SECRET = readEnv("VERCEL_AUTOMATION_BYPASS_SECRET");

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeCheck(
  key: SmokeCheckKey,
  status: CheckStatus,
  severity: CheckSeverity,
  evidence: string,
  details: Record<string, unknown> = {}
): SmokeCheck {
  return { key, status, severity, evidence, details };
}

function hasForbiddenSensitiveFields(payload: Record<string, unknown> | null): boolean {
  if (!payload || typeof payload !== "object") return false;
  const text = JSON.stringify(payload);
  return (
    text.includes("tenant_id") ||
    text.includes("secret_hash") ||
    text.includes("token_lookup_key") ||
    text.includes("secret_alg")
  );
}

function parseRequiredEnv() {
  const missingCritical: string[] = [];
  if (!APP_ORIGIN) missingCritical.push("APP_ORIGIN or SMOKE_APP_URL");
  if (!SUPABASE_URL) missingCritical.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!ANON_KEY) {
    missingCritical.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!SERVICE_ROLE_KEY) missingCritical.push("SUPABASE_SERVICE_ROLE_KEY");
  return { missingCritical, hasPepper: Boolean(SALES_SOURCE_SECRET_PEPPER) };
}

async function parseJsonSafe(response: Response): Promise<Record<string, unknown> | null> {
  return (await response.json().catch(() => null)) as Record<string, unknown> | null;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 20000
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
    return await fetch(url, { ...options, headers, signal: controller.signal, redirect: "manual" });
  } finally {
    clearTimeout(timeout);
  }
}

async function callSalesSourcesApi(
  method: "GET" | "POST" | "PATCH",
  bearer: string | null,
  body?: Record<string, unknown>
): Promise<HttpResult> {
  const headers = new Headers();
  if (bearer) headers.set("authorization", `Bearer ${bearer}`);
  if (body) headers.set("content-type", "application/json");

  const response = await fetchWithTimeout(`${APP_ORIGIN}/api/sales-sources`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await parseJsonSafe(response);
  return {
    status: response.status,
    payload,
    redirected: response.status >= 300 && response.status < 400,
    location: response.headers.get("location"),
  };
}

function createSmokeCredentials() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    email: `smoke.sales.sources.${suffix}@origemads.local`,
    password: `Tmp!${Date.now()}Aa`,
  };
}

function getStringField(row: unknown, field: string): string | null {
  if (!row || typeof row !== "object") return null;
  const value = (row as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

async function ensureTenantForUser(admin: SupabaseClient, userId: string, email: string): Promise<string> {
  const existingTenant = await admin.from("tenants").select("id").eq("owner_id", userId).limit(1).maybeSingle();
  if (existingTenant.error) throw new Error(`resolve tenant failed: ${existingTenant.error.message}`);
  const existingTenantId = getStringField(existingTenant.data, "id");
  if (existingTenantId) return existingTenantId;

  const tenantId = randomUUID();
  const insertTenant = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Sales Sources",
    email,
    owner_id: userId,
    created_at: nowIso(),
  });
  if (insertTenant.error) throw new Error(`create tenant failed: ${insertTenant.error.message}`);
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
      full_name: "Smoke Sales Sources User",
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

async function createSmokeActor(admin: SupabaseClient, anon: SupabaseClient): Promise<SmokeActor> {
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

async function countSourcesByName(admin: SupabaseClient, name: string): Promise<number> {
  const result = await admin.from("sales_sources").select("id", { count: "exact", head: true }).eq("name", name);
  if (result.error) throw new Error(`count sales_sources failed: ${result.error.message}`);
  return result.count ?? 0;
}

function getItem(payload: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!payload || typeof payload !== "object") return null;
  const item = payload.item;
  return item && typeof item === "object" ? (item as Record<string, unknown>) : null;
}

function getItems(payload: Record<string, unknown> | null): Record<string, unknown>[] {
  if (!payload || typeof payload !== "object") return [];
  const items = payload.items;
  if (!Array.isArray(items)) return [];
  return items.filter((row) => row && typeof row === "object") as Record<string, unknown>[];
}

async function main() {
  const checks: SmokeCheck[] = [];
  const env = parseRequiredEnv();

  if (env.missingCritical.length > 0) {
    checks.push(
      makeCheck(
        "get_unauth_rejected",
        "NOT_EXECUTED",
        "WARNING",
        "env crítica ausente; smoke não executado",
        { missing_env: env.missingCritical }
      )
    );
    return printReport(checks, { app_origin: APP_ORIGIN || null, missing_critical_env: env.missingCritical });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });

  const actor = await createSmokeActor(admin, anon);
  const createdName = `CRM Smoke ${Date.now()}`;
  const poisonPostName = `CRM Tenant Poison ${Date.now()}`;

  const unauthGet = await callSalesSourcesApi("GET", null);
  const unauthGetOk =
    (unauthGet.status === 401 || unauthGet.redirected) &&
    (!unauthGet.payload || !Array.isArray((unauthGet.payload as Record<string, unknown>).items));
  checks.push(
    unauthGetOk
      ? makeCheck("get_unauth_rejected", "PASS", "INFO", "GET sem auth rejeitado sem dados", {
          status: unauthGet.status,
          redirected: unauthGet.redirected,
          location: unauthGet.location,
        })
      : makeCheck("get_unauth_rejected", "FAIL", "BLOQUEADOR_CRITICO", "GET sem auth retornou dados ou não foi rejeitado", {
          status: unauthGet.status,
          redirected: unauthGet.redirected,
          location: unauthGet.location,
          payload_keys: Object.keys(unauthGet.payload || {}),
        })
  );

  const preUnauthPostCount = await countSourcesByName(admin, createdName);
  const unauthPost = await callSalesSourcesApi("POST", null, {
    source_type: "crm",
    provider: "custom",
    name: createdName,
  });
  const postUnauthCount = await countSourcesByName(admin, createdName);
  const unauthPostOk =
    (unauthPost.status === 401 || unauthPost.redirected) && postUnauthCount === preUnauthPostCount;
  checks.push(
    unauthPostOk
      ? makeCheck("post_unauth_rejected_no_insert", "PASS", "INFO", "POST sem auth rejeitado sem insert", {
          status: unauthPost.status,
          redirected: unauthPost.redirected,
          before_count: preUnauthPostCount,
          after_count: postUnauthCount,
        })
      : makeCheck("post_unauth_rejected_no_insert", "FAIL", "BLOQUEADOR_CRITICO", "POST sem auth aceito ou inseriu sales_source", {
          status: unauthPost.status,
          redirected: unauthPost.redirected,
          before_count: preUnauthPostCount,
          after_count: postUnauthCount,
        })
  );

  let createdSourceId: string | null = null;

  if (!env.hasPepper) {
    checks.push(
      makeCheck(
        "post_auth_valid_created_sanitized",
        "SKIPPED_ENV",
        "WARNING",
        "SALES_SOURCE_SECRET_PEPPER ausente; cenário de criação pulado sem insert",
        { missing_env: ["SALES_SOURCE_SECRET_PEPPER"], impact: "cenários 3-10 dependentes de source criada" }
      )
    );

    const dependentKeys: SmokeCheckKey[] = [
      "get_auth_lists_created_sanitized",
      "post_tenant_poison_rejected",
      "patch_inactive_ok",
      "patch_revoked_ok",
      "patch_active_rejected",
      "patch_tenant_poison_rejected",
      "patch_not_found_404",
    ];

    for (const key of dependentKeys) {
      checks.push(
        makeCheck(key, "NOT_EXECUTED", "WARNING", "não executado por ausência de SALES_SOURCE_SECRET_PEPPER", {
          missing_env: ["SALES_SOURCE_SECRET_PEPPER"],
        })
      );
    }

    return printReport(checks, {
      app_origin: APP_ORIGIN,
      actor_email: actor.email,
      tenant_id: actor.tenantId,
      sales_source_secret_pepper_present: false,
    });
  }

  const preAuthPostCount = await countSourcesByName(admin, createdName);
  const authPost = await callSalesSourcesApi("POST", actor.bearer, {
    source_type: "crm",
    provider: "custom",
    name: createdName,
  });
  const postAuthCount = await countSourcesByName(admin, createdName);
  const postItem = getItem(authPost.payload);
  const postSecret = authPost.payload?.secret;
  const postHasForbidden = hasForbiddenSensitiveFields(authPost.payload);
  const secretLooksValid = typeof postSecret === "string" && postSecret.startsWith("oa_src_") && postSecret.length > 20;
  const postSanitizedOk =
    authPost.status === 201 &&
    postAuthCount === preAuthPostCount + 1 &&
    postItem !== null &&
    secretLooksValid &&
    !postHasForbidden;

  if (postItem && typeof postItem.id === "string") {
    createdSourceId = postItem.id;
  }

  checks.push(
    postSanitizedOk
      ? makeCheck("post_auth_valid_created_sanitized", "PASS", "INFO", "POST auth criou source e retornou secret uma única vez", {
          status: authPost.status,
          created_delta: postAuthCount - preAuthPostCount,
          source_id: createdSourceId,
          secret_shape: typeof postSecret === "string" ? `${postSecret.slice(0, 6)}...len${postSecret.length}` : "missing",
          forbidden_fields_present: postHasForbidden,
        })
      : makeCheck("post_auth_valid_created_sanitized", "FAIL", "BLOQUEADOR_CRITICO", "POST auth não atendeu contrato sanitizado", {
          status: authPost.status,
          created_delta: postAuthCount - preAuthPostCount,
          has_item: Boolean(postItem),
          has_secret: typeof postSecret === "string",
          secret_shape: typeof postSecret === "string" ? `${postSecret.slice(0, 6)}...len${postSecret.length}` : "missing",
          forbidden_fields_present: postHasForbidden,
          payload_keys: Object.keys(authPost.payload || {}),
        })
  );

  const authGet = await callSalesSourcesApi("GET", actor.bearer);
  const authGetItems = getItems(authGet.payload);
  const foundCreated = authGetItems.find((row) => row.id === createdSourceId) || null;
  const getHasSecret = JSON.stringify(authGet.payload || {}).includes('"secret"');
  const getHasForbidden = hasForbiddenSensitiveFields(authGet.payload);
  const authGetOk = authGet.status === 200 && Boolean(foundCreated) && !getHasSecret && !getHasForbidden;
  checks.push(
    authGetOk
      ? makeCheck("get_auth_lists_created_sanitized", "PASS", "INFO", "GET auth listou source criada sem campos sensíveis", {
          status: authGet.status,
          items_count: authGetItems.length,
          found_created: Boolean(foundCreated),
          has_secret_field: getHasSecret,
          forbidden_fields_present: getHasForbidden,
        })
      : makeCheck("get_auth_lists_created_sanitized", "FAIL", "BLOQUEADOR_CRITICO", "GET auth retornou campos sensíveis ou não listou source", {
          status: authGet.status,
          items_count: authGetItems.length,
          found_created: Boolean(foundCreated),
          has_secret_field: getHasSecret,
          forbidden_fields_present: getHasForbidden,
        })
  );

  const prePoisonCount = await countSourcesByName(admin, poisonPostName);
  const poisonPost = await callSalesSourcesApi("POST", actor.bearer, {
    tenant_id: "00000000-0000-0000-0000-000000000000",
    source_type: "crm",
    provider: "custom",
    name: poisonPostName,
  });
  const postPoisonCount = await countSourcesByName(admin, poisonPostName);
  const poisonOk = poisonPost.status === 400 && postPoisonCount === prePoisonCount;
  checks.push(
    poisonOk
      ? makeCheck("post_tenant_poison_rejected", "PASS", "INFO", "POST com tenant_id falso rejeitado", {
          status: poisonPost.status,
          before_count: prePoisonCount,
          after_count: postPoisonCount,
        })
      : makeCheck("post_tenant_poison_rejected", "FAIL", "BLOQUEADOR_CRITICO", "POST aceitou tenant_id falso ou inseriu registro", {
          status: poisonPost.status,
          before_count: prePoisonCount,
          after_count: postPoisonCount,
        })
  );

  if (!createdSourceId) {
    checks.push(
      makeCheck("patch_inactive_ok", "NOT_EXECUTED", "WARNING", "source_id ausente após POST válido", {}),
      makeCheck("patch_revoked_ok", "NOT_EXECUTED", "WARNING", "source_id ausente após POST válido", {}),
      makeCheck("patch_active_rejected", "NOT_EXECUTED", "WARNING", "source_id ausente após POST válido", {}),
      makeCheck("patch_tenant_poison_rejected", "NOT_EXECUTED", "WARNING", "source_id ausente após POST válido", {}),
      makeCheck("patch_not_found_404", "NOT_EXECUTED", "WARNING", "source_id ausente após POST válido", {})
    );

    return printReport(checks, {
      app_origin: APP_ORIGIN,
      actor_email: actor.email,
      tenant_id: actor.tenantId,
      sales_source_secret_pepper_present: true,
      created_source_id: null,
    });
  }

  const patchInactive = await callSalesSourcesApi("PATCH", actor.bearer, {
    id: createdSourceId,
    status: "inactive",
  });
  const patchInactiveItem = getItem(patchInactive.payload);
  const patchInactiveHasForbidden = hasForbiddenSensitiveFields(patchInactive.payload);
  const patchInactiveOk =
    patchInactive.status === 200 &&
    patchInactiveItem?.status === "inactive" &&
    !patchInactiveHasForbidden;
  checks.push(
    patchInactiveOk
      ? makeCheck("patch_inactive_ok", "PASS", "INFO", "PATCH inactive aplicado com retorno sanitizado", {
          status: patchInactive.status,
          item_status: patchInactiveItem?.status,
          forbidden_fields_present: patchInactiveHasForbidden,
        })
      : makeCheck("patch_inactive_ok", "FAIL", "BLOQUEADOR_CRITICO", "PATCH inactive falhou ou vazou campo sensível", {
          status: patchInactive.status,
          item_status: patchInactiveItem?.status,
          forbidden_fields_present: patchInactiveHasForbidden,
        })
  );

  const patchRevoked = await callSalesSourcesApi("PATCH", actor.bearer, {
    id: createdSourceId,
    status: "revoked",
  });
  const patchRevokedItem = getItem(patchRevoked.payload);
  const patchRevokedHasForbidden = hasForbiddenSensitiveFields(patchRevoked.payload);
  const patchRevokedOk =
    patchRevoked.status === 200 &&
    patchRevokedItem?.status === "revoked" &&
    !patchRevokedHasForbidden;
  checks.push(
    patchRevokedOk
      ? makeCheck("patch_revoked_ok", "PASS", "INFO", "PATCH revoked aplicado com retorno sanitizado", {
          status: patchRevoked.status,
          item_status: patchRevokedItem?.status,
          forbidden_fields_present: patchRevokedHasForbidden,
        })
      : makeCheck("patch_revoked_ok", "FAIL", "BLOQUEADOR_CRITICO", "PATCH revoked falhou ou vazou campo sensível", {
          status: patchRevoked.status,
          item_status: patchRevokedItem?.status,
          forbidden_fields_present: patchRevokedHasForbidden,
        })
  );

  const patchActive = await callSalesSourcesApi("PATCH", actor.bearer, {
    id: createdSourceId,
    status: "active",
  });
  const patchActiveOk = patchActive.status === 400;
  checks.push(
    patchActiveOk
      ? makeCheck("patch_active_rejected", "PASS", "INFO", "PATCH active rejeitado", { status: patchActive.status })
      : makeCheck("patch_active_rejected", "FAIL", "BLOQUEADOR_CRITICO", "PATCH active não foi rejeitado", {
          status: patchActive.status,
          payload_keys: Object.keys(patchActive.payload || {}),
        })
  );

  const patchPoison = await callSalesSourcesApi("PATCH", actor.bearer, {
    id: createdSourceId,
    status: "inactive",
    tenant_id: "00000000-0000-0000-0000-000000000000",
  });
  const patchPoisonOk = patchPoison.status === 400;
  checks.push(
    patchPoisonOk
      ? makeCheck("patch_tenant_poison_rejected", "PASS", "INFO", "PATCH com tenant_id falso rejeitado", {
          status: patchPoison.status,
        })
      : makeCheck("patch_tenant_poison_rejected", "FAIL", "BLOQUEADOR_CRITICO", "PATCH aceitou tenant_id falso", {
          status: patchPoison.status,
          payload_keys: Object.keys(patchPoison.payload || {}),
        })
  );

  const patchNotFound = await callSalesSourcesApi("PATCH", actor.bearer, {
    id: "00000000-0000-4000-8000-000000000000",
    status: "inactive",
  });
  const patchNotFoundOk = patchNotFound.status === 404;
  checks.push(
    patchNotFoundOk
      ? makeCheck("patch_not_found_404", "PASS", "INFO", "PATCH source inexistente retornou 404", {
          status: patchNotFound.status,
        })
      : makeCheck("patch_not_found_404", "FAIL", "WARNING", "PATCH source inexistente não retornou 404", {
          status: patchNotFound.status,
          payload_keys: Object.keys(patchNotFound.payload || {}),
        })
  );

  printReport(checks, {
    app_origin: APP_ORIGIN,
    actor_email: actor.email,
    tenant_id: actor.tenantId,
    sales_source_secret_pepper_present: true,
    created_source_id: createdSourceId,
  });
}

function printReport(checks: SmokeCheck[], context: Record<string, unknown>) {
  const totals = {
    PASS: checks.filter((c) => c.status === "PASS").length,
    FAIL: checks.filter((c) => c.status === "FAIL").length,
    SKIPPED_ENV: checks.filter((c) => c.status === "SKIPPED_ENV").length,
    NOT_EXECUTED: checks.filter((c) => c.status === "NOT_EXECUTED").length,
  };

  const blockers = checks.filter((c) => c.status === "FAIL" && c.severity === "BLOQUEADOR_CRITICO");
  const failures = checks.filter((c) => c.status === "FAIL");
  const notExecuted = checks.filter((c) => c.status === "NOT_EXECUTED");
  const warnings = checks.filter((c) => c.severity === "WARNING" && c.status !== "PASS");

  const report = {
    ok: failures.length === 0 && notExecuted.length === 0,
    context,
    totals,
    blockers,
    warnings,
    checks,
  };

  console.log(
    `SALES_SOURCES_API_SMOKE_SUMMARY PASS=${totals.PASS} FAIL=${totals.FAIL} SKIPPED_ENV=${totals.SKIPPED_ENV} NOT_EXECUTED=${totals.NOT_EXECUTED} BLOCKERS=${blockers.length} WARNINGS=${warnings.length}`
  );
  console.log(JSON.stringify(report, null, 2));

  if (!report.ok) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  const checks: SmokeCheck[] = [
    makeCheck(
      "get_unauth_rejected",
      "NOT_EXECUTED",
      "BLOQUEADOR_CRITICO",
      "falha inesperada antes da execução completa do smoke",
      { error: message }
    ),
  ];
  printReport(checks, { app_origin: APP_ORIGIN || null, unexpected_error: message });
  process.exitCode = 1;
});
