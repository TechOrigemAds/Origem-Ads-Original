import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildAssistantSummary } from "../lib/origem-assistant/buildAssistantSummary";
import { buildReceiptPayloadCandidate } from "../lib/origem-assistant/buildReceiptPayloadCandidate";

type CheckStatus = "PASS" | "FAIL" | "WARN";
type Check = {
  key: string;
  status: CheckStatus;
  detail: string;
  data?: Record<string, unknown>;
};

const APP_ORIGIN =
  process.env.APP_ORIGIN?.trim() || process.env.SMOKE_APP_URL?.trim() || "";
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim() || "";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
const ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  "";
const CRON_SECRET =
  process.env.CRON_SECRET?.trim() ||
  process.env.VERCEL_CRON_SECRET?.trim() ||
  process.env.CONTROL_ROOM_SECRET?.trim() ||
  "";
const VERCEL_BYPASS = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim() || "";
const RAW_REPLY = process.env.ORIGEM_ASSISTANT_RADAR_E2E_REPLY?.trim() || "1 venda 1200";

const KNOWN_FORBIDDEN = {
  tenantId: "319e0cb8-e036-4d2f-9f73-711a187c5446",
  shortRefs: new Set(["OA-6C23A", "OA-WPEHF", "OA-VFRKK"]),
  trackingId: "fce75fec-5e35-4c2b-aea5-b7fa6418f528",
};

function nowIso(): string {
  return new Date().toISOString();
}

function readJsonSafe(value: string): Record<string, unknown> | null {
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function addCheck(
  checks: Check[],
  key: string,
  status: CheckStatus,
  detail: string,
  data?: Record<string, unknown>
): void {
  checks.push({ key, status, detail, data });
}

function printAndExit(checks: Check[], codeOnSuccess: 0 | 1 = 0): never {
  for (const check of checks) {
    const line = `${check.status} ${check.key} - ${check.detail}`;
    if (check.status === "FAIL") {
      console.error(line);
      if (check.data) console.error(`  data=${JSON.stringify(check.data)}`);
    } else {
      console.log(line);
      if (check.data) console.log(`  data=${JSON.stringify(check.data)}`);
    }
  }
  const passCount = checks.filter((c) => c.status === "PASS").length;
  const warnCount = checks.filter((c) => c.status === "WARN").length;
  const failCount = checks.filter((c) => c.status === "FAIL").length;
  const summary = `SUMMARY ${failCount > 0 ? "FAIL" : "PASS"} pass=${passCount} warn=${warnCount} fail=${failCount}`;
  if (failCount > 0) {
    console.error(summary);
    process.exit(1);
  }
  console.log(summary);
  process.exit(codeOnSuccess);
}

function requiredEnvMissing(): string[] {
  const missing: string[] = [];
  if (!APP_ORIGIN) missing.push("APP_ORIGIN or SMOKE_APP_URL");
  if (!SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!ANON_KEY)
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!CRON_SECRET)
    missing.push("CRON_SECRET or VERCEL_CRON_SECRET or CONTROL_ROOM_SECRET");
  return missing;
}

async function fetchWithHeaders(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = 30000, ...rest } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(rest.headers ?? {});
  if (VERCEL_BYPASS) headers.set("x-vercel-protection-bypass", VERCEL_BYPASS);
  try {
    return await fetch(url, { ...rest, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function parseJsonResponse(res: Response): Promise<Record<string, unknown> | null> {
  const text = await res.text();
  return readJsonSafe(text);
}

function extractShortRefFromWaText(location: string): string | null {
  try {
    const url = new URL(location);
    const text = url.searchParams.get("text");
    if (!text) return null;
    const decoded = decodeURIComponent(text);
    const match = /OA-[A-Z2-9]{5}/i.exec(decoded);
    return match ? match[0].toUpperCase() : null;
  } catch {
    return null;
  }
}

async function createSmokeUser(
  admin: SupabaseClient
): Promise<{ userId: string; email: string; password: string }> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `assistant-radar-e2e.${suffix}@origemads.local`;
  const password = `Tmp!${Date.now()}Aa`;
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error || !created.data.user?.id) {
    throw new Error(`create smoke user failed: ${created.error?.message ?? "missing user id"}`);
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
  if (existing.error) {
    throw new Error(`resolve tenant failed: ${existing.error.message}`);
  }
  const existingId = (existing.data as { id?: string } | null)?.id ?? null;
  if (existingId) return existingId;

  const tenantId = randomUUID();
  const created = await admin.from("tenants").insert({
    id: tenantId,
    name: "assistant-radar-e2e tenant",
    email,
    owner_id: userId,
    created_at: nowIso(),
  });
  if (created.error) throw new Error(`create tenant failed: ${created.error.message}`);
  return tenantId;
}

async function bindUserToTenant(
  admin: SupabaseClient,
  userId: string,
  tenantId: string,
  email: string
): Promise<void> {
  const stamp = nowIso();
  const profile = await admin.from("users_profile").upsert(
    {
      user_id: userId,
      email,
      full_name: "assistant-radar-e2e user",
      tenant_id: tenantId,
      created_at: stamp,
      updated_at: stamp,
    },
    { onConflict: "user_id" }
  );
  if (profile.error) throw new Error(`users_profile upsert failed: ${profile.error.message}`);

  const member = await admin.from("tenant_members").upsert(
    {
      tenant_id: tenantId,
      user_id: userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );
  if (member.error) throw new Error(`tenant_members upsert failed: ${member.error.message}`);
}

async function createSmokeAd(admin: SupabaseClient, tenantId: string): Promise<string> {
  const adId = randomUUID();
  const created = await admin.from("ads").insert({
    id: adId,
    tenant_id: tenantId,
    name: "assistant-radar-e2e ad",
    destination_url: "https://wa.me/5511999990000",
    platform: "meta",
  });
  if (created.error) throw new Error(`create ad failed: ${created.error.message}`);
  return adId;
}

async function createSmokeWhatsappLink(
  admin: SupabaseClient,
  tenantId: string,
  adId: string
): Promise<{ id: string; slug: string }> {
  const id = randomUUID();
  const rand = Math.random().toString(36).slice(2, 9);
  const slug = `assistant-radar-e2e-${rand}`;
  const refCode = `are2e${rand}`;
  const created = await admin.from("tracking_links").insert({
    id,
    tenant_id: tenantId,
    ad_id: adId,
    name: "assistant-radar-e2e link",
    slug,
    ref_code: refCode,
    link_code: refCode,
    channel: "meta",
    destination_type: "whatsapp",
    phone_number: "5511999990000",
    prefill_message: "Olá! Vim pelo anúncio e quero saber mais sobre {ref}.",
    utm_source: "meta",
    utm_medium: "paid-social",
    active: true,
    created_at: nowIso(),
  });
  if (created.error) throw new Error(`create tracking_link failed: ${created.error.message}`);
  return { id, slug };
}

async function main() {
  const missing = requiredEnvMissing();
  if (missing.length > 0) {
    console.log(JSON.stringify({ status: "SKIPPED_ENV", missing }, null, 2));
    process.exit(0);
  }

  const checks: Check[] = [];
  addCheck(checks, "assistant_radar_e2e_env_present", "PASS", "env crítica presente");
  addCheck(
    checks,
    "assistant_radar_e2e_no_direct_order_insert",
    "PASS",
    "script não faz insert direto em orders"
  );
  addCheck(
    checks,
    "assistant_radar_e2e_no_direct_event_insert",
    "PASS",
    "script não faz insert direto em tracking_events para simular venda"
  );
  addCheck(
    checks,
    "assistant_radar_e2e_no_direct_attribution_insert",
    "PASS",
    "script não faz insert direto em attribution_results"
  );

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
  addCheck(checks, "assistant_radar_e2e_smoke_tenant_ready", "PASS", "tenant smoke pronto", {
    tenant_id: tenantId,
    user_id: userId,
  });
  addCheck(checks, "assistant_radar_e2e_tracking_link_ready", "PASS", "tracking_link smoke pronto", {
    tracking_link_id: link.id,
    slug: link.slug,
  });

  const login = await anon.auth.signInWithPassword({ email, password });
  const bearer = login.data.session?.access_token ?? null;
  if (!bearer) {
    addCheck(checks, "assistant_radar_e2e_receipt_post_ok", "FAIL", "login smoke falhou", {
      error: login.error?.message ?? "no session",
    });
    printAndExit(checks, 1);
  }

  const clickRes = await fetchWithHeaders(`${APP_ORIGIN}/r/${link.slug}`, {
    method: "GET",
    redirect: "manual",
  });
  const location = clickRes.headers.get("location") ?? "";
  const redirectOk = clickRes.status === 302 && location.startsWith("https://wa.me/");
  addCheck(
    checks,
    "assistant_radar_e2e_redirect_ok",
    redirectOk ? "PASS" : "FAIL",
    redirectOk ? "redirect para wa.me confirmado" : "redirect inválido",
    { status: clickRes.status, location_prefix: location.slice(0, 80) }
  );
  if (!redirectOk) {
    printAndExit(checks, 1);
  }

  const shortRef = extractShortRefFromWaText(location);
  const shortRefOk = typeof shortRef === "string" && /^OA-[A-Z2-9]{5}$/.test(shortRef);
  addCheck(
    checks,
    "assistant_radar_e2e_short_ref_extracted_from_wa_text",
    shortRefOk ? "PASS" : "FAIL",
    shortRefOk ? "short_ref extraído do text do wa.me" : "short_ref ausente/inválido",
    { short_ref: shortRef }
  );
  if (!shortRefOk || !shortRef) {
    printAndExit(checks, 1);
  }

  const sessionLookup = await admin
    .from("tracking_sessions")
    .select("id, tracking_id, short_ref")
    .eq("tenant_id", tenantId)
    .eq("short_ref", shortRef)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const trackingId =
    typeof sessionLookup.data?.tracking_id === "string"
      ? sessionLookup.data.tracking_id
      : null;
  addCheck(
    checks,
    "assistant_radar_e2e_tracking_session_found",
    !!sessionLookup.data && !!trackingId ? "PASS" : "FAIL",
    !!sessionLookup.data && !!trackingId ? "tracking_session encontrada" : "tracking_session ausente",
    { session_id: sessionLookup.data?.id ?? null, tracking_id: trackingId }
  );
  if (!trackingId) {
    printAndExit(checks, 1);
  }

  const clickEventLookup = await admin
    .from("click_events")
    .select("id")
    .eq("tracking_link_id", link.id)
    .contains("metadata", { tracking_id: trackingId })
    .limit(1)
    .maybeSingle();
  addCheck(
    checks,
    "assistant_radar_e2e_click_event_found",
    !!clickEventLookup.data ? "PASS" : "FAIL",
    !!clickEventLookup.data ? "click_event encontrado" : "click_event ausente",
    { click_event_id: clickEventLookup.data?.id ?? null }
  );

  const summary = await buildAssistantSummary({
    supabase: admin,
    tenantId,
    windowHours: 1,
    limit: 10,
  });
  addCheck(
    checks,
    "assistant_radar_e2e_summary_ready",
    summary.status === "ready" ? "PASS" : "FAIL",
    summary.status === "ready" ? "summary ready" : "summary não ready",
    { summary_status: summary.status, item_count: summary.items.length }
  );
  const summaryHasShortRef = summary.items.some((item) => item.shortRef === shortRef);
  addCheck(
    checks,
    "assistant_radar_e2e_summary_contains_short_ref",
    summaryHasShortRef ? "PASS" : "FAIL",
    summaryHasShortRef ? "summary contém short_ref" : "summary sem short_ref",
    { short_ref: shortRef }
  );

  const payloadResult = buildReceiptPayloadCandidate({
    tenantId,
    summary: {
      status: summary.status,
      generatedAt: summary.generatedAt,
      items: summary.items,
    },
    rawReply: RAW_REPLY,
  });
  addCheck(
    checks,
    "assistant_radar_e2e_receipt_payload_built",
    payloadResult.status === "would_call_receipt" ? "PASS" : "FAIL",
    payloadResult.status === "would_call_receipt"
      ? "payload candidate built"
      : "payload candidate não gerou would_call_receipt",
    { result_status: payloadResult.status }
  );
  if (payloadResult.status !== "would_call_receipt") {
    printAndExit(checks, 1);
  }

  const payloadAny = payloadResult.receiptPayload as Record<string, unknown>;
  addCheck(
    checks,
    "assistant_radar_e2e_payload_uses_short_ref",
    payloadResult.receiptPayload.tracking_id === shortRef ? "PASS" : "FAIL",
    payloadResult.receiptPayload.tracking_id === shortRef
      ? "payload usa short_ref"
      : "payload não usa short_ref",
    { payload_tracking_id: payloadResult.receiptPayload.tracking_id, short_ref: shortRef }
  );
  addCheck(
    checks,
    "assistant_radar_e2e_payload_has_no_tenant_id",
    Object.prototype.hasOwnProperty.call(payloadAny, "tenant_id") ? "FAIL" : "PASS",
    Object.prototype.hasOwnProperty.call(payloadAny, "tenant_id")
      ? "payload contém tenant_id"
      : "payload sem tenant_id"
  );

  const baseExternalOrderId = payloadResult.receiptPayload.external_order_id;
  const externalOrderId = baseExternalOrderId.startsWith("assistant-radar-e2e:")
    ? baseExternalOrderId
    : baseExternalOrderId.replace(/^assistant:/, "assistant-radar-e2e:");

  const receiptPost = await fetchWithHeaders(`${APP_ORIGIN}/api/receipt`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${bearer}`,
    },
    body: JSON.stringify({
      tracking_id: payloadResult.receiptPayload.tracking_id,
      revenue: payloadResult.receiptPayload.revenue,
      currency: payloadResult.receiptPayload.currency,
      external_order_id: externalOrderId,
      notes: payloadResult.receiptPayload.notes ?? "Origem Assistant Core",
    }),
  });
  const receiptJson = await parseJsonResponse(receiptPost);
  const receiptOk = receiptPost.status === 200 && receiptJson?.ok === true;
  addCheck(
    checks,
    "assistant_radar_e2e_receipt_post_ok",
    receiptOk ? "PASS" : "FAIL",
    receiptOk ? "/api/receipt OK" : "/api/receipt falhou",
    { status: receiptPost.status, response: receiptJson }
  );
  if (!receiptOk) {
    printAndExit(checks, 1);
  }

  const orderLookup = await admin
    .from("orders")
    .select("id, tracking_id, order_id")
    .eq("tenant_id", tenantId)
    .eq("order_id", externalOrderId)
    .maybeSingle();
  const orderRow = orderLookup.data;
  addCheck(
    checks,
    "assistant_radar_e2e_order_created",
    !!orderRow?.id ? "PASS" : "FAIL",
    !!orderRow?.id ? "order criada" : "order ausente",
    { order_row_id: orderRow?.id ?? null, order_id: orderRow?.order_id ?? null }
  );
  addCheck(
    checks,
    "assistant_radar_e2e_order_internal_id_captured",
    !!orderRow?.id ? "PASS" : "FAIL",
    !!orderRow?.id ? "orderRow.id interno capturado" : "orderRow.id interno ausente",
    { order_row_id: orderRow?.id ?? null }
  );
  if (!orderRow?.id) {
    printAndExit(checks, 1);
  }

  const trackingEventLookup = await admin
    .from("tracking_events")
    .select("id, provider, tracking_id, unique_external_id")
    .eq("tenant_id", tenantId)
    .eq("unique_external_id", externalOrderId)
    .maybeSingle();
  addCheck(
    checks,
    "assistant_radar_e2e_tracking_event_created",
    !!trackingEventLookup.data?.id && trackingEventLookup.data.provider === "receipt"
      ? "PASS"
      : "FAIL",
    !!trackingEventLookup.data?.id && trackingEventLookup.data.provider === "receipt"
      ? "tracking_event provider=receipt criado"
      : "tracking_event receipt ausente",
    {
      event_id: trackingEventLookup.data?.id ?? null,
      provider: trackingEventLookup.data?.provider ?? null,
    }
  );

  const normalizedOk =
    orderRow.tracking_id === trackingId &&
    trackingEventLookup.data?.tracking_id === trackingId &&
    orderRow.tracking_id !== shortRef;
  addCheck(
    checks,
    "assistant_radar_e2e_tracking_id_normalized",
    normalizedOk ? "PASS" : "FAIL",
    normalizedOk ? "tracking_id normalizado para UUID" : "tracking_id não normalizado",
    {
      expected_uuid: trackingId,
      order_tracking_id: orderRow.tracking_id,
      event_tracking_id: trackingEventLookup.data?.tracking_id ?? null,
      short_ref: shortRef,
    }
  );

  const attrRes = await fetchWithHeaders(
    `${APP_ORIGIN}/api/cron/attribution?tenant_id=${tenantId}&limit=1000`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
      timeoutMs: 45000,
    }
  );
  const attrJson = await parseJsonResponse(attrRes);
  const attrRunnerOk = attrRes.ok && attrJson?.status === "WORKER_LIVE";
  addCheck(
    checks,
    "assistant_radar_e2e_attribution_runner_ok",
    attrRunnerOk ? "PASS" : "FAIL",
    attrRunnerOk ? "runner attribution respondeu WORKER_LIVE" : "runner attribution falhou",
    { status: attrRes.status, response: attrJson }
  );
  if (!attrRunnerOk) {
    printAndExit(checks, 1);
  }

  let attrRow:
    | {
        id: string;
        tracking_id: string;
        order_id: string;
        attributed_revenue: number | null;
        tenant_id: string;
      }
    | null = null;
  let attempts = 0;
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    attempts = attempt;
    const lookup = await admin
      .from("attribution_results")
      .select("id, tracking_id, order_id, attributed_revenue, tenant_id")
      .eq("tenant_id", tenantId)
      .eq("order_id", orderRow.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lookup.data?.id) {
      attrRow = lookup.data as {
        id: string;
        tracking_id: string;
        order_id: string;
        attributed_revenue: number | null;
        tenant_id: string;
      };
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  addCheck(
    checks,
    "assistant_radar_e2e_attribution_result_persisted",
    attrRow ? "PASS" : "FAIL",
    attrRow ? "attribution_result encontrado" : "attribution_result ausente após polling",
    { attempts, order_row_id: orderRow.id }
  );
  if (!attrRow) {
    printAndExit(checks, 1);
  }
  addCheck(
    checks,
    "assistant_radar_e2e_attribution_matches_order_internal_id",
    attrRow.order_id === orderRow.id ? "PASS" : "FAIL",
    attrRow.order_id === orderRow.id ? "order_id interno confere" : "order_id interno divergente",
    { attr_order_id: attrRow.order_id, order_row_id: orderRow.id }
  );
  addCheck(
    checks,
    "assistant_radar_e2e_attribution_matches_tracking_id",
    attrRow.tracking_id === trackingId ? "PASS" : "FAIL",
    attrRow.tracking_id === trackingId ? "tracking_id confere" : "tracking_id divergente",
    { attr_tracking_id: attrRow.tracking_id, expected_tracking_id: trackingId }
  );
  addCheck(
    checks,
    "assistant_radar_e2e_attribution_matches_tenant_id",
    attrRow.tenant_id === tenantId ? "PASS" : "FAIL",
    attrRow.tenant_id === tenantId ? "tenant_id confere" : "tenant_id divergente",
    { attr_tenant_id: attrRow.tenant_id, expected_tenant_id: tenantId }
  );

  const radarRes = await fetchWithHeaders(`${APP_ORIGIN}/api/radar`, {
    method: "GET",
    headers: { Authorization: `Bearer ${bearer}` },
  });
  const radarJson = await parseJsonResponse(radarRes);
  addCheck(
    checks,
    "assistant_radar_e2e_radar_api_ok",
    radarRes.ok ? "PASS" : "FAIL",
    radarRes.ok ? "radar api ok" : "radar api falhou",
    { status: radarRes.status }
  );
  if (!radarRes.ok) {
    printAndExit(checks, 1);
  }
  const radarRows = Array.isArray(radarJson?.radar) ? (radarJson?.radar as Record<string, unknown>[]) : [];
  const radarWarning =
    typeof radarJson?.radar_warning === "string" ? (radarJson.radar_warning as string) : null;
  if (radarRows.length > 0) {
    addCheck(checks, "assistant_radar_e2e_radar_not_silent", "PASS", "radar retornou linhas", {
      radar_rows_count: radarRows.length,
      radar_warning: radarWarning,
    });
  } else if (radarWarning && attrRow) {
    addCheck(
      checks,
      "assistant_radar_e2e_radar_not_silent",
      "WARN",
      "radar vazio com warning e attribution comprovado (esperado em tenant novo sem ad_spend)",
      { radar_warning: radarWarning, radar_rows_count: 0 }
    );
  } else {
    addCheck(
      checks,
      "assistant_radar_e2e_radar_not_silent",
      "FAIL",
      "radar silencioso sem justificativa",
      { radar_warning: radarWarning, radar_rows_count: radarRows.length }
    );
  }

  const isolated =
    tenantId !== KNOWN_FORBIDDEN.tenantId &&
    trackingId !== KNOWN_FORBIDDEN.trackingId &&
    !KNOWN_FORBIDDEN.shortRefs.has(shortRef);
  addCheck(
    checks,
    "assistant_radar_e2e_isolated_from_known_examples",
    isolated ? "PASS" : "FAIL",
    isolated ? "dados smoke isolados de exemplos proibidos" : "dados proibidos reutilizados",
    { tenant_id: tenantId, tracking_id: trackingId, short_ref: shortRef }
  );

  printAndExit(checks, 0);
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`FAIL unhandled - ${message}`);
  process.exit(1);
});
