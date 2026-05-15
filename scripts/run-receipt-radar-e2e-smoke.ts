import path from "node:path";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckSeverity = "INFO" | "WARNING" | "BLOQUEADOR_CRITICO";

type CheckKey =
  | "receipt_radar_e2e_whatsapp_redirect_contains_short_ref"
  | "receipt_radar_e2e_tracking_session_persisted"
  | "receipt_radar_e2e_click_event_persisted"
  | "receipt_radar_e2e_receipt_created_event_and_order"
  | "receipt_radar_e2e_tracking_id_normalized"
  | "receipt_radar_e2e_attribution_result_persisted"
  | "receipt_radar_e2e_radar_not_silent";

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
const CRON_SECRET =
  readEnv("CRON_SECRET") ||
  readEnv("VERCEL_CRON_SECRET") ||
  readEnv("CONTROL_ROOM_SECRET");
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

function extractShortRef(locationUrl: string): string | null {
  const decoded = (() => {
    try {
      return decodeURIComponent(locationUrl);
    } catch {
      return locationUrl;
    }
  })();
  const match = /OA-[A-Z2-9]{5}/i.exec(decoded);
  return match ? match[0] : null;
}

async function fetchWithHeaders(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = 30000, ...fetchOpts } = options;
  const headers = new Headers(fetchOpts.headers ?? {});
  if (VERCEL_BYPASS) headers.set("x-vercel-protection-bypass", VERCEL_BYPASS);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...fetchOpts, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function parseJsonSafe(
  res: Response
): Promise<Record<string, unknown> | null> {
  return (await res.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
}

async function createSmokeUser(
  admin: SupabaseClient
): Promise<{ userId: string; email: string; password: string }> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `smoke.rre2e.${suffix}@origemads.local`;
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
    name: "Smoke Receipt Radar E2E",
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
      full_name: "Smoke Receipt Radar E2E User",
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
    name: "Smoke Receipt Radar E2E Ad",
    destination_url: "https://wa.me/5511999990000",
    platform: "meta",
  });
  if (error) throw new Error(`create ad failed: ${error.message}`);
  return adId;
}

async function createSmokeWhatsappLink(
  admin: SupabaseClient,
  tenantId: string,
  adId: string
): Promise<{ id: string; slug: string }> {
  const id = randomUUID();
  const rand = Math.random().toString(36).slice(2, 9);
  const slug = `smoke-rre2e-${rand}`;
  const refCode = `rre${rand}`;
  const { error } = await admin.from("tracking_links").insert({
    id,
    tenant_id: tenantId,
    ad_id: adId,
    name: "Smoke Receipt Radar E2E Link",
    slug,
    ref_code: refCode,
    link_code: refCode,
    channel: "meta",
    destination_type: "whatsapp",
    phone_number: "5511999990000",
    prefill_message:
      "Olá! Vim pelo anúncio e quero saber mais sobre {ref}.",
    utm_source: "meta",
    utm_medium: "paid-social",
    active: true,
    created_at: nowIso(),
  });
  if (error) throw new Error(`create tracking_link failed: ${error.message}`);
  return { id, slug };
}

async function main() {
  const checks: SmokeCheck[] = [];
  const allKeys: CheckKey[] = [
    "receipt_radar_e2e_whatsapp_redirect_contains_short_ref",
    "receipt_radar_e2e_tracking_session_persisted",
    "receipt_radar_e2e_click_event_persisted",
    "receipt_radar_e2e_receipt_created_event_and_order",
    "receipt_radar_e2e_tracking_id_normalized",
    "receipt_radar_e2e_attribution_result_persisted",
    "receipt_radar_e2e_radar_not_silent",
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
  const link = await createSmokeWhatsappLink(admin, tenantId, adId);

  const login = await anon.auth.signInWithPassword({ email, password });
  const bearer = login.data.session?.access_token ?? null;
  if (!bearer) {
    throw new Error(
      `smoke login failed: ${login.error?.message ?? "no session"}`
    );
  }

  // 1. WhatsApp redirect contains short_ref
  const clickRes = await fetchWithHeaders(`${APP_ORIGIN}/r/${link.slug}`, {
    method: "GET",
    redirect: "manual",
  });
  const location = clickRes.headers.get("location") ?? "";
  const shortRef = extractShortRef(location)?.toUpperCase() ?? null;
  const sessionByShortRef = shortRef
    ? await admin
        .from("tracking_sessions")
        .select("tracking_id, short_ref")
        .eq("tenant_id", tenantId)
        .eq("short_ref", shortRef)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null, error: null };
  const trackingId =
    typeof sessionByShortRef.data?.tracking_id === "string"
      ? sessionByShortRef.data.tracking_id
      : null;

  const redirectOk =
    clickRes.status === 302 &&
    location.startsWith("https://wa.me/") &&
    shortRef !== null &&
    sessionByShortRef.data?.short_ref === shortRef;
  checks.push(
    redirectOk
      ? makeCheck(
          "receipt_radar_e2e_whatsapp_redirect_contains_short_ref",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "clique WhatsApp retornou 302 + wa.me + OA-XXXXX",
          {
            status: clickRes.status,
            location_prefix: location.slice(0, 60),
            short_ref: shortRef,
            tracking_id: trackingId,
          }
        )
      : makeCheck(
          "receipt_radar_e2e_whatsapp_redirect_contains_short_ref",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "clique WhatsApp não retornou wa.me com OA válido",
          {
            status: clickRes.status,
            location_prefix: location.slice(0, 60),
            short_ref: shortRef,
            session_lookup_error: sessionByShortRef.error?.message ?? null,
          }
        )
  );

  if (!trackingId) {
    for (const key of allKeys.slice(1)) {
      checks.push(
        makeCheck(
          key,
          "NOT_EXECUTED",
          "BLOQUEADOR_CRITICO",
          "não executado: tracking_id ausente do passo anterior",
          {}
        )
      );
    }
    return printReport(checks, {
      app_origin: APP_ORIGIN,
      tenant_id: tenantId,
      slug: link.slug,
      tracking_id: null,
    });
  }

  // 2. Tracking session persisted
  const sess = await admin
    .from("tracking_sessions")
    .select("id, tenant_id")
    .eq("tracking_id", trackingId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const sessionOk = !!sess.data?.id && sess.data.tenant_id === tenantId;
  checks.push(
    sessionOk
      ? makeCheck(
          "receipt_radar_e2e_tracking_session_persisted",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "tracking_session persistida para o tenant correto",
          { session_id: sess.data?.id, tenant_id: sess.data?.tenant_id }
        )
      : makeCheck(
          "receipt_radar_e2e_tracking_session_persisted",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "tracking_session ausente ou tenant errado",
          {
            found: !!sess.data,
            tenant_id_match: sess.data?.tenant_id === tenantId,
            error: sess.error?.message ?? null,
          }
        )
  );

  // 3. Click event persisted
  const ce = await admin
    .from("click_events")
    .select("id")
    .eq("tracking_link_id", link.id)
    .contains("metadata", { tracking_id: trackingId })
    .maybeSingle();
  const ceOk = !!ce.data?.id;
  checks.push(
    ceOk
      ? makeCheck(
          "receipt_radar_e2e_click_event_persisted",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "click_event persistido para o tracking_link",
          { click_event_id: ce.data?.id }
        )
      : makeCheck(
          "receipt_radar_e2e_click_event_persisted",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "click_event ausente",
          { error: ce.error?.message ?? null }
        )
  );

  // 4. POST /api/receipt and verify event + order
  const receiptOrderId = `receipt-radar-e2e-${randomUUID()}`;
  const receiptRes = await fetchWithHeaders(`${APP_ORIGIN}/api/receipt`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${bearer}`,
    },
    body: JSON.stringify({
      tracking_id: shortRef,
      revenue: 197,
      currency: "BRL",
      external_order_id: receiptOrderId,
      notes: "Smoke receipt radar e2e",
    }),
  });
  const receiptPayload = await parseJsonSafe(receiptRes);

  const receiptHttp = receiptRes.status === 200 && receiptPayload?.ok === true;

  const teRow = receiptHttp
    ? await admin
        .from("tracking_events")
        .select("id, tracking_id, provider")
        .eq("tenant_id", tenantId)
        .eq("tracking_id", trackingId)
        .eq("unique_external_id", receiptOrderId)
        .maybeSingle()
    : { data: null, error: null };

  const orderRow = receiptHttp
    ? await admin
        .from("orders")
        .select("id, tracking_id, order_id")
        .eq("tenant_id", tenantId)
        .eq("order_id", receiptOrderId)
        .maybeSingle()
    : { data: null, error: null };

  const receiptOk =
    receiptHttp &&
    !!teRow.data &&
    teRow.data.provider === "receipt" &&
    !!orderRow.data;

  checks.push(
    receiptOk
      ? makeCheck(
          "receipt_radar_e2e_receipt_created_event_and_order",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "/api/receipt retornou 200; tracking_event provider=receipt e order criados",
          {
            receipt_status: receiptRes.status,
            order_key: receiptPayload?.order_key,
            tracking_event_id: teRow.data?.id,
            order_id: orderRow.data?.id,
          }
        )
      : makeCheck(
          "receipt_radar_e2e_receipt_created_event_and_order",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "/api/receipt falhou ou cadeia não persistiu",
          {
            receipt_status: receiptRes.status,
            receipt_http_ok: receiptHttp,
            event_found: !!teRow.data,
            event_provider: teRow.data?.provider ?? null,
            order_found: !!orderRow.data,
            receipt_error: receiptPayload?.error ?? null,
          }
        )
  );

  // 5. tracking_id normalized (no trk: prefix persisted)
  const trkPrefixEvent = await admin
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("tracking_id", `trk:${trackingId}`)
    .limit(1)
    .maybeSingle();
  const trkPrefixOrder = await admin
    .from("orders")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("tracking_id", `trk:${trackingId}`)
    .limit(1)
    .maybeSingle();
  const normalizedOk =
    teRow.data?.tracking_id === trackingId &&
    orderRow.data?.tracking_id === trackingId &&
    !trkPrefixEvent.data &&
    !trkPrefixOrder.data &&
    teRow.data?.tracking_id !== shortRef &&
    orderRow.data?.tracking_id !== shortRef;
  checks.push(
    normalizedOk
      ? makeCheck(
          "receipt_radar_e2e_tracking_id_normalized",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "tracking_id salvo como UUID puro em tracking_event e order",
          {
            event_tracking_id: teRow.data?.tracking_id,
            order_tracking_id: orderRow.data?.tracking_id,
            trk_prefix_in_event: !!trkPrefixEvent.data,
            trk_prefix_in_order: !!trkPrefixOrder.data,
            short_ref_persisted_as_tracking_id:
              teRow.data?.tracking_id === shortRef ||
              orderRow.data?.tracking_id === shortRef,
          }
        )
      : makeCheck(
          "receipt_radar_e2e_tracking_id_normalized",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "tracking_id não normalizado corretamente",
          {
            event_tracking_id: teRow.data?.tracking_id ?? null,
            order_tracking_id: orderRow.data?.tracking_id ?? null,
            trk_prefix_in_event: !!trkPrefixEvent.data,
            trk_prefix_in_order: !!trkPrefixOrder.data,
            short_ref_persisted_as_tracking_id:
              teRow.data?.tracking_id === shortRef ||
              orderRow.data?.tracking_id === shortRef,
          }
        )
  );

  // 6. Attribution result persisted
  if (!CRON_SECRET) {
    checks.push(
      makeCheck(
        "receipt_radar_e2e_attribution_result_persisted",
        "SKIPPED_ENV",
        "BLOQUEADOR_CRITICO",
        "CRON_SECRET ausente; attribution cron não pode ser acionado",
        { missing_env: "CRON_SECRET or VERCEL_CRON_SECRET or CONTROL_ROOM_SECRET" }
      )
    );
    checks.push(
      makeCheck(
        "receipt_radar_e2e_radar_not_silent",
        "SKIPPED_ENV",
        "WARNING",
        "pulado: attribution não executada",
        {}
      )
    );
  } else {
    const attrRes = await fetchWithHeaders(
      `${APP_ORIGIN}/api/cron/attribution?tenant_id=${tenantId}&limit=1000`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${CRON_SECRET}` },
        timeoutMs: 45000,
      }
    );

    const attrLookup = orderRow.data?.id
      ? await admin
          .from("attribution_results")
          .select("id, tracking_id, order_id, attributed_revenue")
          .eq("tenant_id", tenantId)
          .eq("order_id", orderRow.data.id)
          .maybeSingle()
      : { data: null, error: null };

    const attrOk =
      attrRes.ok &&
      !!attrLookup.data?.id &&
      attrLookup.data.tracking_id === trackingId;

    checks.push(
      attrOk
        ? makeCheck(
            "receipt_radar_e2e_attribution_result_persisted",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "attribution_result persistido para a order do recibo",
            {
              cron_status: attrRes.status,
              attribution_result_id: attrLookup.data?.id,
              tracking_id: attrLookup.data?.tracking_id,
              order_id: attrLookup.data?.order_id,
              attributed_revenue: attrLookup.data?.attributed_revenue,
            }
          )
        : makeCheck(
            "receipt_radar_e2e_attribution_result_persisted",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "attribution_result ausente para a order do recibo",
            {
              cron_status: attrRes.status,
              cron_ok: attrRes.ok,
              attr_found: !!attrLookup.data,
              attr_tracking_id: attrLookup.data?.tracking_id ?? null,
              order_id_used: orderRow.data?.id ?? null,
              lookup_error: attrLookup.error?.message ?? null,
            }
          )
    );

    // 7. Radar not silent
    const radarRes = await fetchWithHeaders(`${APP_ORIGIN}/api/radar`, {
      method: "GET",
      headers: { Authorization: `Bearer ${bearer}` },
      timeoutMs: 30000,
    });
    const radarPayload = await parseJsonSafe(radarRes);
    const radarRows = Array.isArray(radarPayload?.radar)
      ? (radarPayload.radar as Record<string, unknown>[])
      : [];
    const radarWarning =
      typeof radarPayload?.radar_warning === "string"
        ? radarPayload.radar_warning
        : null;

    const adRow = radarRows.find(
      (row) =>
        row.ad_account_id === adId ||
        row.account_ref === adId
    );
    const adRevenue =
      typeof adRow?.revenue_30d === "number" ? adRow.revenue_30d : 0;
    const adConversions =
      typeof adRow?.conversions_30d === "number" ? adRow.conversions_30d : 0;

    const radarOk =
      radarRes.ok &&
      (radarRows.length > 0 || radarWarning !== null) &&
      !!adRow &&
      (adRevenue > 0 || adConversions > 0);

    checks.push(
      radarOk
        ? makeCheck(
            "receipt_radar_e2e_radar_not_silent",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "radar respondeu com linha do ad de smoke com revenue/conversions",
            {
              radar_status: radarRes.status,
              radar_rows_count: radarRows.length,
              ad_row_found: !!adRow,
              revenue_30d: adRevenue,
              conversions_30d: adConversions,
              radar_warning: radarWarning,
            }
          )
        : makeCheck(
            "receipt_radar_e2e_radar_not_silent",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "radar silencioso ou sem linha do ad de smoke com revenue/conversions",
            {
              radar_status: radarRes.status,
              radar_rows_count: radarRows.length,
              ad_row_found: !!adRow,
              revenue_30d: adRevenue,
              conversions_30d: adConversions,
              radar_warning: radarWarning,
              payload_keys: Object.keys(radarPayload ?? {}),
            }
          )
    );
  }

  printReport(checks, {
    app_origin: APP_ORIGIN,
    tenant_id: tenantId,
    ad_id: adId,
    slug: link.slug,
    short_ref: shortRef,
    tracking_id: trackingId,
    receipt_order_id: receiptOrderId,
    cron_secret_present: Boolean(CRON_SECRET),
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
    `RECEIPT_RADAR_E2E_SMOKE_SUMMARY PASS=${totals.PASS} FAIL=${totals.FAIL} SKIPPED_ENV=${totals.SKIPPED_ENV} NOT_EXECUTED=${totals.NOT_EXECUTED} BLOCKERS=${blockers.length} WARNINGS=${warnings.length}`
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
      "receipt_radar_e2e_whatsapp_redirect_contains_short_ref",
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
