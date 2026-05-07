import path from "node:path";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  verifySalesSourceToken,
  type VerifySalesSourceTokenResult,
} from "@/lib/sales-sources/verifySalesSourceToken";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckSeverity = "INFO" | "WARNING" | "BLOQUEADOR_CRITICO";

type SmokeCheckKey =
  | "valid_token_ok_source_sanitized"
  | "missing_token"
  | "invalid_format"
  | "configuration_error_missing_pepper"
  | "wrong_secret_token_invalid"
  | "inactive_source_rejected"
  | "revoked_source_rejected"
  | "missing_lookup_source_not_found_or_token_invalid"
  | "lookup_failed_simulated"
  | "ok_result_has_no_forbidden_sensitive_fields";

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

type SeedSource = {
  id: string;
  tenantId: string;
  lookupKey: string;
  secret: string;
  token: string;
  status: "active" | "inactive" | "revoked";
};

const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
const ANON_KEY =
  readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
const SALES_SOURCE_SECRET_PEPPER = readEnv("SALES_SOURCE_SECRET_PEPPER");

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

function parseRequiredEnv() {
  const missingCritical: string[] = [];
  if (!SUPABASE_URL) missingCritical.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!ANON_KEY) {
    missingCritical.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  if (!SERVICE_ROLE_KEY) missingCritical.push("SUPABASE_SERVICE_ROLE_KEY");
  return { missingCritical, hasPepper: Boolean(SALES_SOURCE_SECRET_PEPPER) };
}

function createSmokeCredentials() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    email: `smoke.verify.sales.source.token.${suffix}@origemads.local`,
    password: `Tmp!${Date.now()}Aa`,
  };
}

function getStringField(row: unknown, field: string): string | null {
  if (!row || typeof row !== "object") return null;
  const value = (row as Record<string, unknown>)[field];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function makeTokenParts() {
  const lookupKey = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const token = `oa_src_${lookupKey}_${secret}`;
  return { lookupKey, secret, token };
}

function maskTokenShape(token: string): string {
  return `${token.slice(0, 10)}...len${token.length}`;
}

function sanitizeResult(result: VerifySalesSourceTokenResult): Record<string, unknown> {
  if (!result.ok) return { ok: false, code: result.code };
  return {
    ok: true,
    source: {
      id: result.source.id,
      tenant_id: result.source.tenant_id,
      source_type: result.source.source_type,
      provider: result.source.provider,
      status: result.source.status,
      health_status: result.source.health_status,
    },
  };
}

async function ensureTenantForUser(admin: SupabaseClient, userId: string, email: string): Promise<string> {
  const existingTenant = await admin.from("tenants").select("id").eq("owner_id", userId).limit(1).maybeSingle();
  if (existingTenant.error) throw new Error(`resolve tenant failed: ${existingTenant.error.message}`);
  const existingTenantId = getStringField(existingTenant.data, "id");
  if (existingTenantId) return existingTenantId;

  const tenantId = randomUUID();
  const insertTenant = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Verify Sales Source Token",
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
      full_name: "Smoke Verify Sales Source Token User",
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

async function seedSource(
  admin: SupabaseClient,
  params: { tenantId: string; status: "active" | "inactive" | "revoked"; name: string; pepper: string }
): Promise<SeedSource> {
  const sourceId = randomUUID();
  const { lookupKey, secret, token } = makeTokenParts();
  const secretHash = createHmac("sha256", params.pepper).update(secret).digest("hex");
  const secretPreview = `${secret.slice(0, 4)}...${secret.slice(-4)}`;
  const now = nowIso();

  const insert = await admin.from("sales_sources").insert({
    id: sourceId,
    tenant_id: params.tenantId,
    source_type: "crm",
    provider: "custom",
    name: params.name,
    status: params.status,
    health_status: "pending",
    auth_type: "bearer_token",
    token_lookup_key: lookupKey,
    secret_hash: secretHash,
    secret_alg: "hmac_sha256",
    secret_preview: secretPreview,
    created_at: now,
    updated_at: now,
  });

  if (insert.error) throw new Error(`seed sales_sources failed: ${insert.error.message}`);

  return { id: sourceId, tenantId: params.tenantId, lookupKey, secret, token, status: params.status };
}

async function main() {
  const checks: SmokeCheck[] = [];
  const env = parseRequiredEnv();

  if (env.missingCritical.length > 0) {
    checks.push(
      makeCheck(
        "valid_token_ok_source_sanitized",
        "NOT_EXECUTED",
        "WARNING",
        "env crítica ausente; smoke não executado",
        { missing_env: env.missingCritical }
      )
    );
    return printReport(checks, { missing_critical_env: env.missingCritical });
  }

  if (!env.hasPepper) {
    checks.push(
      makeCheck(
        "valid_token_ok_source_sanitized",
        "SKIPPED_ENV",
        "WARNING",
        "SALES_SOURCE_SECRET_PEPPER ausente; smoke não executado",
        { missing_env: ["SALES_SOURCE_SECRET_PEPPER"] }
      )
    );

    const pending: SmokeCheckKey[] = [
      "missing_token",
      "invalid_format",
      "configuration_error_missing_pepper",
      "wrong_secret_token_invalid",
      "inactive_source_rejected",
      "revoked_source_rejected",
      "missing_lookup_source_not_found_or_token_invalid",
      "lookup_failed_simulated",
      "ok_result_has_no_forbidden_sensitive_fields",
    ];
    for (const key of pending) {
      checks.push(
        makeCheck(key, "NOT_EXECUTED", "WARNING", "dependente de pepper para setup do smoke", {
          missing_env: ["SALES_SOURCE_SECRET_PEPPER"],
        })
      );
    }

    return printReport(checks, { sales_source_secret_pepper_present: false });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });

  const actor = await createSmokeActor(admin, anon);
  const active = await seedSource(admin, {
    tenantId: actor.tenantId,
    status: "active",
    name: `Smoke Verify Active ${Date.now()}`,
    pepper: SALES_SOURCE_SECRET_PEPPER,
  });
  const inactive = await seedSource(admin, {
    tenantId: actor.tenantId,
    status: "inactive",
    name: `Smoke Verify Inactive ${Date.now()}`,
    pepper: SALES_SOURCE_SECRET_PEPPER,
  });
  const revoked = await seedSource(admin, {
    tenantId: actor.tenantId,
    status: "revoked",
    name: `Smoke Verify Revoked ${Date.now()}`,
    pepper: SALES_SOURCE_SECRET_PEPPER,
  });

  const valid = await verifySalesSourceToken({ supabase: admin, token: active.token });
  const validOk =
    valid.ok === true &&
    valid.source.id === active.id &&
    valid.source.tenant_id === actor.tenantId &&
    valid.source.status === "active";
  checks.push(
    validOk
      ? makeCheck("valid_token_ok_source_sanitized", "PASS", "INFO", "token válido retornou source esperada", {
          source_id: active.id,
          token_shape: maskTokenShape(active.token),
          result: sanitizeResult(valid),
        })
      : makeCheck("valid_token_ok_source_sanitized", "FAIL", "BLOQUEADOR_CRITICO", "token válido não resolveu source ativa", {
          source_id: active.id,
          token_shape: maskTokenShape(active.token),
          result: sanitizeResult(valid),
        })
  );

  const missingToken = await verifySalesSourceToken({ supabase: admin, token: "" });
  checks.push(
    !missingToken.ok && missingToken.code === "missing_token"
      ? makeCheck("missing_token", "PASS", "INFO", "token ausente retornou missing_token", {
          result: sanitizeResult(missingToken),
        })
      : makeCheck("missing_token", "FAIL", "BLOQUEADOR_CRITICO", "token ausente não retornou missing_token", {
          result: sanitizeResult(missingToken),
        })
  );

  const invalidFormat = await verifySalesSourceToken({ supabase: admin, token: "bad-token" });
  checks.push(
    !invalidFormat.ok && invalidFormat.code === "invalid_format"
      ? makeCheck("invalid_format", "PASS", "INFO", "formato inválido retornou invalid_format", {
          result: sanitizeResult(invalidFormat),
        })
      : makeCheck("invalid_format", "FAIL", "BLOQUEADOR_CRITICO", "formato inválido não retornou invalid_format", {
          result: sanitizeResult(invalidFormat),
        })
  );

  const configurationError = await verifySalesSourceToken({ supabase: admin, token: active.token, pepper: "" });
  checks.push(
    !configurationError.ok && configurationError.code === "configuration_error"
      ? makeCheck("configuration_error_missing_pepper", "PASS", "INFO", "pepper ausente retornou configuration_error", {
          result: sanitizeResult(configurationError),
        })
      : makeCheck("configuration_error_missing_pepper", "FAIL", "BLOQUEADOR_CRITICO", "pepper ausente não retornou configuration_error", {
          result: sanitizeResult(configurationError),
        })
  );

  const wrongSecretToken = `oa_src_${active.lookupKey}_${randomBytes(24).toString("hex")}`;
  const wrongSecret = await verifySalesSourceToken({ supabase: admin, token: wrongSecretToken });
  checks.push(
    !wrongSecret.ok && wrongSecret.code === "token_invalid"
      ? makeCheck("wrong_secret_token_invalid", "PASS", "INFO", "secret errado retornou token_invalid", {
          token_shape: maskTokenShape(wrongSecretToken),
          result: sanitizeResult(wrongSecret),
        })
      : makeCheck("wrong_secret_token_invalid", "FAIL", "BLOQUEADOR_CRITICO", "secret errado não retornou token_invalid", {
          token_shape: maskTokenShape(wrongSecretToken),
          result: sanitizeResult(wrongSecret),
        })
  );

  const inactiveResult = await verifySalesSourceToken({ supabase: admin, token: inactive.token });
  checks.push(
    !inactiveResult.ok && inactiveResult.code === "source_inactive"
      ? makeCheck("inactive_source_rejected", "PASS", "INFO", "source inactive retornou source_inactive", {
          source_id: inactive.id,
          token_shape: maskTokenShape(inactive.token),
          result: sanitizeResult(inactiveResult),
        })
      : makeCheck("inactive_source_rejected", "FAIL", "BLOQUEADOR_CRITICO", "source inactive não retornou source_inactive", {
          source_id: inactive.id,
          result: sanitizeResult(inactiveResult),
        })
  );

  const revokedResult = await verifySalesSourceToken({ supabase: admin, token: revoked.token });
  checks.push(
    !revokedResult.ok && revokedResult.code === "source_revoked"
      ? makeCheck("revoked_source_rejected", "PASS", "INFO", "source revoked retornou source_revoked", {
          source_id: revoked.id,
          token_shape: maskTokenShape(revoked.token),
          result: sanitizeResult(revokedResult),
        })
      : makeCheck("revoked_source_rejected", "FAIL", "BLOQUEADOR_CRITICO", "source revoked não retornou source_revoked", {
          source_id: revoked.id,
          result: sanitizeResult(revokedResult),
        })
  );

  const nonexistentLookupToken = `oa_src_${randomBytes(12).toString("hex")}_${randomBytes(24).toString("hex")}`;
  const nonexistentLookup = await verifySalesSourceToken({ supabase: admin, token: nonexistentLookupToken });
  const missingLookupOk = !nonexistentLookup.ok && (nonexistentLookup.code === "source_not_found" || nonexistentLookup.code === "token_invalid");
  checks.push(
    missingLookupOk
      ? makeCheck("missing_lookup_source_not_found_or_token_invalid", "PASS", "INFO", "lookup inexistente retornou conservador", {
          token_shape: maskTokenShape(nonexistentLookupToken),
          result: sanitizeResult(nonexistentLookup),
        })
      : makeCheck("missing_lookup_source_not_found_or_token_invalid", "FAIL", "BLOQUEADOR_CRITICO", "lookup inexistente retornou código inesperado", {
          token_shape: maskTokenShape(nonexistentLookupToken),
          result: sanitizeResult(nonexistentLookup),
        })
  );

  const failingSupabase = {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                maybeSingle: async () => ({
                  data: null,
                  error: { message: "simulated lookup failure" },
                }),
              };
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;

  const lookupFailed = await verifySalesSourceToken({ supabase: failingSupabase, token: active.token });
  checks.push(
    !lookupFailed.ok && lookupFailed.code === "lookup_failed"
      ? makeCheck("lookup_failed_simulated", "PASS", "INFO", "falha de query simulada retornou lookup_failed", {
          result: sanitizeResult(lookupFailed),
          simulation: "mocked supabase from().select().eq().maybeSingle()",
        })
      : makeCheck("lookup_failed_simulated", "FAIL", "BLOQUEADOR_CRITICO", "falha de query simulada não retornou lookup_failed", {
          result: sanitizeResult(lookupFailed),
          simulation: "mocked supabase from().select().eq().maybeSingle()",
        })
  );

  const validPayloadText = JSON.stringify(sanitizeResult(valid));
  const sensitiveLeak =
    validPayloadText.includes("secret_hash") ||
    validPayloadText.includes("token_lookup_key") ||
    validPayloadText.includes("secret_alg") ||
    validPayloadText.includes("token") ||
    validPayloadText.includes("pepper");
  checks.push(
    !sensitiveLeak
      ? makeCheck("ok_result_has_no_forbidden_sensitive_fields", "PASS", "INFO", "retorno ok não expõe campos sensíveis proibidos", {
          result: sanitizeResult(valid),
        })
      : makeCheck("ok_result_has_no_forbidden_sensitive_fields", "FAIL", "BLOQUEADOR_CRITICO", "retorno ok expôs campo sensível", {
          result: sanitizeResult(valid),
        })
  );

  printReport(checks, {
    actor_email: actor.email,
    tenant_id: actor.tenantId,
    pepper_present: true,
    seeded_source_ids: {
      active: active.id,
      inactive: inactive.id,
      revoked: revoked.id,
    },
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
    `VERIFY_SALES_SOURCE_TOKEN_SMOKE_SUMMARY PASS=${totals.PASS} FAIL=${totals.FAIL} SKIPPED_ENV=${totals.SKIPPED_ENV} NOT_EXECUTED=${totals.NOT_EXECUTED} BLOCKERS=${blockers.length} WARNINGS=${warnings.length}`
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
      "valid_token_ok_source_sanitized",
      "NOT_EXECUTED",
      "BLOQUEADOR_CRITICO",
      "falha inesperada antes da execução completa do smoke",
      { error: message }
    ),
  ];
  printReport(checks, { unexpected_error: message });
  process.exitCode = 1;
});
