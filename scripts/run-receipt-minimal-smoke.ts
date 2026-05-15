import path from "node:path";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckSeverity = "INFO" | "WARNING" | "BLOQUEADOR_CRITICO";

type CheckKey =
  | "receipt_unauth_rejected"
  | "receipt_valid_trk_creates_canonical_order"
  | "receipt_valid_short_ref_creates_canonical_order"
  | "receipt_valid_uuid_creates_canonical_order"
  | "receipt_duplicate_external_order_id_idempotent"
  | "receipt_invalid_tracking_id_rejected"
  | "receipt_missing_revenue_rejected"
  | "receipt_zero_revenue_rejected"
  | "receipt_without_external_order_id_generates_unique";

type SmokeCheck = {
  key: CheckKey;
  status: CheckStatus;
  severity: CheckSeverity;
  evidence: string;
  details: Record<string, unknown>;
};

const APP_ORIGIN =
  readEnv("APP_ORIGIN") || readEnv("SMOKE_APP_URL") || "http://localhost:3000";
const SUPABASE_URL = readEnv("NEXT_PUBLIC_SUPABASE_URL") || readEnv("SUPABASE_URL");
const SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
const ANON_KEY =
  readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
  readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const VERCEL_BYPASS = readEnv("VERCEL_AUTOMATION_BYPASS_SECRET");

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeCheck(
  key: CheckKey,
  status: CheckStatus,
  severity: CheckSeverity,
  evidence: string,
  details: Record<string, unknown> = {}
): SmokeCheck {
  return { key, status, severity, evidence, details };
}

function parseRequiredEnv(): string[] {
  const missing: string[] = [];
  if (!SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!ANON_KEY)
    missing.push(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    );
  return missing;
}

async function callReceiptApi(
  bearer: string | null,
  body: Record<string, unknown>
): Promise<{ status: number; payload: Record<string, unknown> | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (bearer) headers["Authorization"] = `Bearer ${bearer}`;
  if (VERCEL_BYPASS) headers["x-vercel-protection-bypass"] = VERCEL_BYPASS;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${APP_ORIGIN}/api/receipt`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    return { status: res.status, payload };
  } finally {
    clearTimeout(timeout);
  }
}

async function createSmokeUser(
  admin: SupabaseClient
): Promise<{ userId: string; email: string; password: string }> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `smoke.receipt.${suffix}@origemads.local`;
  const password = `Tmp!${Date.now()}Aa`;
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error || !created.data.user?.id) {
    throw new Error(
      `create smoke user failed: ${created.error?.message ?? "missing user id"}`
    );
  }
  return { userId: created.data.user.id, email, password };
}

async function createSmokeTenant(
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
  if (existing.error)
    throw new Error(`resolve tenant failed: ${existing.error.message}`);
  const existingId =
    existing.data &&
    typeof existing.data === "object" &&
    typeof (existing.data as Record<string, unknown>).id === "string"
      ? ((existing.data as Record<string, unknown>).id as string)
      : null;
  if (existingId) return existingId;

  const tenantId = randomUUID();
  const { error } = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Receipt Minimal",
    email,
    owner_id: userId,
    created_at: nowIso(),
  });
  if (error) throw new Error(`create tenant failed: ${error.message}`);
  return tenantId;
}

async function bindUserToTenant(
  admin: SupabaseClient,
  userId: string,
  tenantId: string,
  email: string
): Promise<void> {
  const timestamp = nowIso();
  const profile = await admin.from("users_profile").upsert(
    {
      user_id: userId,
      email,
      full_name: "Smoke Receipt User",
      tenant_id: tenantId,
      created_at: timestamp,
      updated_at: timestamp,
    },
    { onConflict: "user_id" }
  );
  if (profile.error)
    throw new Error(`users_profile upsert failed: ${profile.error.message}`);

  const member = await admin.from("tenant_members").upsert(
    {
      tenant_id: tenantId,
      user_id: userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );
  if (member.error)
    throw new Error(`tenant_members upsert failed: ${member.error.message}`);
}

async function createSmokeAd(
  admin: SupabaseClient,
  tenantId: string
): Promise<string> {
  const adId = randomUUID();
  const { error } = await admin.from("ads").insert({
    id: adId,
    tenant_id: tenantId,
    name: "Smoke Receipt Ad",
    destination_url: "https://example.com/smoke-receipt",
    platform: "meta",
  });
  if (error) throw new Error(`create ad failed: ${error.message}`);
  return adId;
}

async function createSmokeUrlTrackingLink(
  admin: SupabaseClient,
  tenantId: string,
  adId: string
): Promise<{ id: string; slug: string }> {
  const id = randomUUID();
  const rand = Math.random().toString(36).slice(2, 9);
  const slug = `smoke-receipt-${rand}`;
  const refCode = `rcpt${rand}`;
  const { error } = await admin.from("tracking_links").insert({
    id,
    tenant_id: tenantId,
    ad_id: adId,
    name: "Smoke Receipt Link",
    slug,
    ref_code: refCode,
    link_code: refCode,
    channel: "meta",
    destination_type: "url",
    destination_url: "https://example.com/smoke-receipt",
    active: true,
    utm_source: "meta",
    utm_medium: "paid-social",
    created_at: nowIso(),
  });
  if (error) throw new Error(`create tracking_link failed: ${error.message}`);
  return { id, slug };
}

async function getRealTrackingId(slug: string): Promise<string | null> {
  const headers: Record<string, string> = {};
  if (VERCEL_BYPASS) headers["x-vercel-protection-bypass"] = VERCEL_BYPASS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${APP_ORIGIN}/r/${slug}`, {
      method: "GET",
      redirect: "manual",
      headers,
      signal: controller.signal,
    });
    const location = res.headers.get("location") ?? "";
    const match = /tracking_id=([0-9a-f-]{36})/i.exec(location);
    return match ? match[1] : null;
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const checks: SmokeCheck[] = [];
  const allKeys: CheckKey[] = [
    "receipt_unauth_rejected",
    "receipt_valid_trk_creates_canonical_order",
    "receipt_valid_short_ref_creates_canonical_order",
    "receipt_valid_uuid_creates_canonical_order",
    "receipt_duplicate_external_order_id_idempotent",
    "receipt_invalid_tracking_id_rejected",
    "receipt_missing_revenue_rejected",
    "receipt_zero_revenue_rejected",
    "receipt_without_external_order_id_generates_unique",
  ];

  const missingEnv = parseRequiredEnv();
  if (missingEnv.length > 0) {
    for (const key of allKeys) {
      checks.push(
        makeCheck(key, "NOT_EXECUTED", "WARNING", "env crítica ausente", {
          missing_env: missingEnv,
        })
      );
    }
    return printReport(checks, {
      app_origin: APP_ORIGIN || null,
      missing_critical_env: missingEnv,
    });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const anon = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false },
  });

  const { userId, email, password } = await createSmokeUser(admin);
  const tenantId = await createSmokeTenant(admin, userId, email);
  await bindUserToTenant(admin, userId, tenantId, email);
  const adId = await createSmokeAd(admin, tenantId);
  const link = await createSmokeUrlTrackingLink(admin, tenantId, adId);

  const trackingId = await getRealTrackingId(link.slug);
  if (!trackingId) {
    throw new Error(`failed to get tracking_id from slug ${link.slug}`);
  }

  const login = await anon.auth.signInWithPassword({ email, password });
  const bearer = login.data.session?.access_token ?? null;
  if (!bearer) {
    throw new Error(
      `smoke login failed: ${login.error?.message ?? "no session"}`
    );
  }

  // 1. Unauth rejected
  const unauthResult = await callReceiptApi(null, {
    tracking_id: trackingId,
    revenue: 197,
    currency: "BRL",
    external_order_id: `receipt-unauth-${Date.now()}`,
  });
  const unauthOk =
    unauthResult.status === 401 || unauthResult.status === 403;
  checks.push(
    unauthOk
      ? makeCheck(
          "receipt_unauth_rejected",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "POST sem auth rejeitado",
          { status: unauthResult.status }
        )
      : makeCheck(
          "receipt_unauth_rejected",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "POST sem auth não foi rejeitado",
          {
            status: unauthResult.status,
            payload_keys: Object.keys(unauthResult.payload ?? {}),
          }
        )
  );

  // 2. Valid with trk: prefix
  const trkExternalId = `receipt-trk-${randomUUID()}`;
  const trkResult = await callReceiptApi(bearer, {
    tracking_id: `trk:${trackingId}`,
    revenue: 197,
    currency: "BRL",
    external_order_id: trkExternalId,
  });
  const trkPayload = trkResult.payload;
  const trkOk =
    trkResult.status === 200 &&
    trkPayload?.ok === true &&
    trkPayload?.receipt === true &&
    typeof trkPayload?.order_key === "string";

  // Verify writes
  const trkEvent = trkOk
    ? await admin
        .from("tracking_events")
        .select("id, tracking_id, provider")
        .eq("tenant_id", tenantId)
        .eq("tracking_id", trackingId)
        .eq("unique_external_id", trkExternalId)
        .maybeSingle()
    : { data: null, error: null };
  const trkOrder = trkOk
    ? await admin
        .from("orders")
        .select("id, tracking_id, order_id")
        .eq("tenant_id", tenantId)
        .eq("order_id", trkExternalId)
        .maybeSingle()
    : { data: null, error: null };
  const trkPrefixEvent = await admin
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("tracking_id", `trk:${trackingId}`)
    .limit(1)
    .maybeSingle();

  const trkEventOk =
    !!trkEvent.data &&
    trkEvent.data.tracking_id === trackingId &&
    trkEvent.data.provider === "receipt";
  const trkOrderOk =
    !!trkOrder.data && trkOrder.data.tracking_id === trackingId;
  const trkNoPrefixInDb = !trkPrefixEvent.data;

  checks.push(
    trkOk && trkEventOk && trkOrderOk && trkNoPrefixInDb
      ? makeCheck(
          "receipt_valid_trk_creates_canonical_order",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "trk:<uuid> aceito, tracking_event e order criados com UUID puro",
          {
            status: trkResult.status,
            order_key: trkPayload?.order_key,
            tracking_event_tracking_id: trkEvent.data?.tracking_id,
            order_tracking_id: trkOrder.data?.tracking_id,
            trk_prefix_in_db: !trkNoPrefixInDb,
          }
        )
      : makeCheck(
          "receipt_valid_trk_creates_canonical_order",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "trk:<uuid> falhou na criação canônica",
          {
            status: trkResult.status,
            http_ok: trkOk,
            event_found: !!trkEvent.data,
            event_tracking_id: trkEvent.data?.tracking_id ?? null,
            order_found: !!trkOrder.data,
            order_tracking_id: trkOrder.data?.tracking_id ?? null,
            trk_prefix_in_db: !trkNoPrefixInDb,
            payload_error: trkPayload?.error ?? null,
          }
        )
  );

  // 3. Valid with OA short_ref
  const sessionForShortRef = await admin
    .from("tracking_sessions")
    .select("short_ref, tracking_id, tenant_id")
    .eq("tenant_id", tenantId)
    .eq("tracking_id", trackingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const shortRefValue =
    typeof sessionForShortRef.data?.short_ref === "string"
      ? sessionForShortRef.data.short_ref
      : null;
  const shortRefRegexOk =
    typeof shortRefValue === "string" && /^OA-[A-Z2-9]{5}$/.test(shortRefValue);

  const shortRefExternalId = `receipt-short-ref-${randomUUID()}`;
  const shortRefResult =
    shortRefRegexOk && shortRefValue
      ? await callReceiptApi(bearer, {
          tracking_id: shortRefValue,
          revenue: 217,
          currency: "BRL",
          external_order_id: shortRefExternalId,
          notes: "Smoke receipt short_ref",
        })
      : { status: 0, payload: null as Record<string, unknown> | null };

  const shortRefPayload = shortRefResult.payload;
  const shortRefHttpOk =
    shortRefResult.status === 200 &&
    shortRefPayload?.ok === true &&
    shortRefPayload?.receipt === true &&
    typeof shortRefPayload?.order_key === "string";

  const shortRefEvent = shortRefHttpOk
    ? await admin
        .from("tracking_events")
        .select("id, tracking_id, provider")
        .eq("tenant_id", tenantId)
        .eq("unique_external_id", shortRefExternalId)
        .maybeSingle()
    : { data: null, error: null };

  const shortRefOrder = shortRefHttpOk
    ? await admin
        .from("orders")
        .select("id, tracking_id, order_id")
        .eq("tenant_id", tenantId)
        .eq("order_id", shortRefExternalId)
        .maybeSingle()
    : { data: null, error: null };

  const shortRefTrackingId = shortRefEvent.data?.tracking_id ?? null;
  const shortRefOrderTrackingId = shortRefOrder.data?.tracking_id ?? null;
  const shortRefTrackingIdPureUuid = Boolean(
    shortRefTrackingId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        shortRefTrackingId
      )
  );
  const shortRefOrderTrackingIdPureUuid = Boolean(
    shortRefOrderTrackingId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        shortRefOrderTrackingId
      )
  );
  const shortRefNotPersistedAsTrackingId =
    !(shortRefTrackingId && shortRefTrackingId.startsWith("OA-")) &&
    !(shortRefOrderTrackingId && shortRefOrderTrackingId.startsWith("OA-"));

  const shortRefOk =
    shortRefRegexOk &&
    shortRefHttpOk &&
    !!shortRefEvent.data &&
    !!shortRefOrder.data &&
    shortRefTrackingIdPureUuid &&
    shortRefOrderTrackingIdPureUuid &&
    shortRefNotPersistedAsTrackingId;

  checks.push(
    shortRefOk
      ? makeCheck(
          "receipt_valid_short_ref_creates_canonical_order",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "OA-XXXXX aceito; tracking_event e order criados com UUID puro",
          {
            status: shortRefResult.status,
            short_ref: shortRefValue,
            resolved_tracking_id: shortRefTrackingId,
            tracking_event_id: shortRefEvent.data?.id ?? null,
            order_id: shortRefOrder.data?.id ?? null,
            order_key: shortRefPayload?.order_key ?? null,
            tracking_id_saved_uuid_pure:
              shortRefTrackingIdPureUuid && shortRefOrderTrackingIdPureUuid,
            oa_persisted_as_tracking_id: !shortRefNotPersistedAsTrackingId,
          }
        )
      : makeCheck(
          "receipt_valid_short_ref_creates_canonical_order",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "OA-XXXXX falhou na criação canônica",
          {
            status: shortRefResult.status,
            short_ref: shortRefValue,
            short_ref_regex_ok: shortRefRegexOk,
            http_ok: shortRefHttpOk,
            event_found: !!shortRefEvent.data,
            order_found: !!shortRefOrder.data,
            event_tracking_id: shortRefTrackingId,
            order_tracking_id: shortRefOrderTrackingId,
            oa_persisted_as_tracking_id: !shortRefNotPersistedAsTrackingId,
            payload_error: shortRefPayload?.error ?? null,
          }
        )
  );

  // 4. Valid with pure UUID
  const uuidExternalId = `receipt-uuid-${randomUUID()}`;
  const uuidResult = await callReceiptApi(bearer, {
    tracking_id: trackingId,
    revenue: 210,
    currency: "BRL",
    external_order_id: uuidExternalId,
  });
  const uuidPayload = uuidResult.payload;
  const uuidOk =
    uuidResult.status === 200 &&
    uuidPayload?.ok === true &&
    uuidPayload?.receipt === true &&
    typeof uuidPayload?.order_key === "string";

  const uuidEvent = uuidOk
    ? await admin
        .from("tracking_events")
        .select("id, tracking_id, provider")
        .eq("tenant_id", tenantId)
        .eq("tracking_id", trackingId)
        .eq("unique_external_id", uuidExternalId)
        .maybeSingle()
    : { data: null, error: null };
  const uuidOrder = uuidOk
    ? await admin
        .from("orders")
        .select("id, tracking_id")
        .eq("tenant_id", tenantId)
        .eq("order_id", uuidExternalId)
        .maybeSingle()
    : { data: null, error: null };

  checks.push(
    uuidOk && !!uuidEvent.data && !!uuidOrder.data
      ? makeCheck(
          "receipt_valid_uuid_creates_canonical_order",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "UUID puro aceito, tracking_event e order criados",
          {
            status: uuidResult.status,
            order_key: uuidPayload?.order_key,
            tracking_event_tracking_id: uuidEvent.data?.tracking_id,
            order_tracking_id: uuidOrder.data?.tracking_id,
          }
        )
      : makeCheck(
          "receipt_valid_uuid_creates_canonical_order",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "UUID puro falhou na criação canônica",
          {
            status: uuidResult.status,
            event_found: !!uuidEvent.data,
            order_found: !!uuidOrder.data,
            payload_error: uuidPayload?.error ?? null,
          }
        )
  );

  // 5. Duplicate external_order_id is idempotent
  const dupEventsBefore = await admin
    .from("tracking_events")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("unique_external_id", trkExternalId);
  const dupResult = await callReceiptApi(bearer, {
    tracking_id: `trk:${trackingId}`,
    revenue: 197,
    currency: "BRL",
    external_order_id: trkExternalId,
  });
  const dupEventsAfter = await admin
    .from("tracking_events")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("unique_external_id", trkExternalId);
  const dupOk =
    (dupResult.status === 200 &&
      (dupResult.payload?.duplicate === true ||
        (dupResult.payload?.ok === true && dupResult.payload?.receipt === true))) &&
    (dupEventsBefore.count ?? 0) === (dupEventsAfter.count ?? 0);
  checks.push(
    dupOk
      ? makeCheck(
          "receipt_duplicate_external_order_id_idempotent",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "external_order_id duplicado não criou nova entrada",
          {
            status: dupResult.status,
            duplicate: dupResult.payload?.duplicate,
            events_before: dupEventsBefore.count,
            events_after: dupEventsAfter.count,
          }
        )
      : makeCheck(
          "receipt_duplicate_external_order_id_idempotent",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "duplicidade não foi tratada corretamente",
          {
            status: dupResult.status,
            events_before: dupEventsBefore.count,
            events_after: dupEventsAfter.count,
            payload_preview: JSON.stringify(dupResult.payload ?? {}).slice(
              0,
              200
            ),
          }
        )
  );

  // 6. Invalid tracking_id rejected
  const invalidResult = await callReceiptApi(bearer, {
    tracking_id: randomUUID(), // valid UUID format but not in DB for this tenant
    revenue: 100,
    currency: "BRL",
    external_order_id: `receipt-invalid-${Date.now()}`,
  });
  const invalidOk =
    invalidResult.status === 404 || invalidResult.status === 403;
  checks.push(
    invalidOk
      ? makeCheck(
          "receipt_invalid_tracking_id_rejected",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "tracking_id inexistente retornou 404/403",
          { status: invalidResult.status }
        )
      : makeCheck(
          "receipt_invalid_tracking_id_rejected",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "tracking_id inexistente não foi rejeitado",
          {
            status: invalidResult.status,
            payload_preview: JSON.stringify(invalidResult.payload ?? {}).slice(
              0,
              200
            ),
          }
        )
  );

  // 7. Missing revenue rejected
  const missingRevResult = await callReceiptApi(bearer, {
    tracking_id: trackingId,
    currency: "BRL",
    external_order_id: `receipt-no-revenue-${Date.now()}`,
  });
  const missingRevOk = missingRevResult.status === 400;
  checks.push(
    missingRevOk
      ? makeCheck(
          "receipt_missing_revenue_rejected",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "sem revenue retornou 400",
          { status: missingRevResult.status }
        )
      : makeCheck(
          "receipt_missing_revenue_rejected",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "sem revenue não retornou 400",
          {
            status: missingRevResult.status,
            payload_preview: JSON.stringify(
              missingRevResult.payload ?? {}
            ).slice(0, 200),
          }
        )
  );

  // 8. Zero revenue rejected
  const zeroRevResult = await callReceiptApi(bearer, {
    tracking_id: trackingId,
    revenue: 0,
    currency: "BRL",
    external_order_id: `receipt-zero-revenue-${Date.now()}`,
  });
  const zeroRevOk = zeroRevResult.status === 400;
  checks.push(
    zeroRevOk
      ? makeCheck(
          "receipt_zero_revenue_rejected",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "revenue=0 retornou 400",
          { status: zeroRevResult.status }
        )
      : makeCheck(
          "receipt_zero_revenue_rejected",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "revenue=0 não foi rejeitado",
          {
            status: zeroRevResult.status,
            payload_preview: JSON.stringify(zeroRevResult.payload ?? {}).slice(
              0,
              200
            ),
          }
        )
  );

  // 9. Without external_order_id generates unique idempotency_key each call
  const noExtResult1 = await callReceiptApi(bearer, {
    tracking_id: trackingId,
    revenue: 50,
    currency: "BRL",
  });
  const noExtResult2 = await callReceiptApi(bearer, {
    tracking_id: trackingId,
    revenue: 75,
    currency: "BRL",
  });
  const key1 = noExtResult1.payload?.idempotency_key;
  const key2 = noExtResult2.payload?.idempotency_key;
  const noExtOk =
    noExtResult1.status === 200 &&
    noExtResult2.status === 200 &&
    typeof key1 === "string" &&
    typeof key2 === "string" &&
    key1 !== key2;
  checks.push(
    noExtOk
      ? makeCheck(
          "receipt_without_external_order_id_generates_unique",
          "PASS",
          "INFO",
          "sem external_order_id gera idempotency_key único por chamada",
          {
            status1: noExtResult1.status,
            status2: noExtResult2.status,
            key1,
            key2,
            keys_different: key1 !== key2,
          }
        )
      : makeCheck(
          "receipt_without_external_order_id_generates_unique",
          "FAIL",
          "WARNING",
          "sem external_order_id não gerou keys únicas",
          {
            status1: noExtResult1.status,
            status2: noExtResult2.status,
            key1: key1 ?? null,
            key2: key2 ?? null,
          }
        )
  );

  printReport(checks, {
    app_origin: APP_ORIGIN,
    actor_email: email,
    tenant_id: tenantId,
    tracking_link_id: link.id,
    slug: link.slug,
    tracking_id: trackingId,
    bearer_obtained: Boolean(bearer),
  });
}

function printReport(
  checks: SmokeCheck[],
  context: Record<string, unknown>
): void {
  const totals = {
    PASS: checks.filter((c) => c.status === "PASS").length,
    FAIL: checks.filter((c) => c.status === "FAIL").length,
    SKIPPED_ENV: checks.filter((c) => c.status === "SKIPPED_ENV").length,
    NOT_EXECUTED: checks.filter((c) => c.status === "NOT_EXECUTED").length,
  };

  const blockers = checks.filter(
    (c) => c.status === "FAIL" && c.severity === "BLOQUEADOR_CRITICO"
  );
  const failures = checks.filter((c) => c.status === "FAIL");
  const notExecuted = checks.filter((c) => c.status === "NOT_EXECUTED");
  const warnings = checks.filter(
    (c) => c.severity === "WARNING" && c.status !== "PASS"
  );

  const report = {
    ok: failures.length === 0 && notExecuted.length === 0,
    context,
    totals,
    blockers,
    warnings,
    checks,
  };

  console.log(
    `RECEIPT_MINIMAL_SMOKE_SUMMARY PASS=${totals.PASS} FAIL=${totals.FAIL} SKIPPED_ENV=${totals.SKIPPED_ENV} NOT_EXECUTED=${totals.NOT_EXECUTED} BLOCKERS=${blockers.length} WARNINGS=${warnings.length}`
  );
  console.log(JSON.stringify(report, null, 2));

  if (!report.ok) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const checks: SmokeCheck[] = [
    makeCheck(
      "receipt_unauth_rejected",
      "NOT_EXECUTED",
      "BLOQUEADOR_CRITICO",
      "falha inesperada antes da execução completa do smoke",
      { error: message }
    ),
  ];
  printReport(checks, {
    app_origin: APP_ORIGIN || null,
    unexpected_error: message,
  });
  process.exitCode = 1;
});
