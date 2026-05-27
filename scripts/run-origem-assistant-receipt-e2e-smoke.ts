import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildAssistantSummary } from "../lib/origem-assistant/buildAssistantSummary";
import { buildReceiptPayloadCandidate } from "../lib/origem-assistant/buildReceiptPayloadCandidate";

type Check = {
  key: string;
  status: "PASS" | "FAIL";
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
const VERCEL_BYPASS = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim() || "";
const RAW_REPLY = process.env.ORIGEM_ASSISTANT_E2E_REPLY?.trim() || "1 venda 1200";
const WINDOW_HOURS = Number(process.env.ORIGEM_ASSISTANT_E2E_WINDOW_HOURS ?? "24");

function nowIso(): string {
  return new Date().toISOString();
}

function parseJsonSafe(value: string): Record<string, unknown> | null {
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function addCheck(
  checks: Check[],
  key: string,
  status: "PASS" | "FAIL",
  detail: string,
  data?: Record<string, unknown>
): boolean {
  checks.push({ key, status, detail, data });
  return status === "PASS";
}

function printChecksAndExit(checks: Check[], exitCode: 0 | 1): never {
  for (const check of checks) {
    const line = `${check.status} ${check.key} - ${check.detail}`;
    if (check.status === "PASS") {
      console.log(line);
    } else {
      console.error(line);
    }
    if (check.data && Object.keys(check.data).length > 0) {
      const payload = JSON.stringify(check.data);
      if (check.status === "PASS") {
        console.log(`  data=${payload}`);
      } else {
        console.error(`  data=${payload}`);
      }
    }
  }
  const passCount = checks.filter((check) => check.status === "PASS").length;
  const failCount = checks.length - passCount;
  const summary = `SUMMARY ${failCount === 0 ? "PASS" : "FAIL"} ${passCount}/${checks.length} passed`;
  if (failCount === 0) {
    console.log(summary);
    process.exit(exitCode);
  }
  console.error(summary);
  process.exit(1);
}

function parseRequiredEnv(): string[] {
  const missing: string[] = [];
  if (!APP_ORIGIN) missing.push("APP_ORIGIN or SMOKE_APP_URL");
  if (!SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL");
  if (!SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!ANON_KEY) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  return missing;
}

async function fetchNoRedirect(
  url: string
): Promise<{ status: number; location: string | null; body: string }> {
  const headers: Record<string, string> = {};
  if (VERCEL_BYPASS) headers["x-vercel-protection-bypass"] = VERCEL_BYPASS;
  const response = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers,
  });
  const body = await response.text();
  return { status: response.status, location: response.headers.get("location"), body };
}

async function postJson(
  url: string,
  bearer: string,
  payload: Record<string, unknown>
): Promise<{ status: number; json: Record<string, unknown> | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${bearer}`,
  };
  if (VERCEL_BYPASS) headers["x-vercel-protection-bypass"] = VERCEL_BYPASS;
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  return { status: response.status, json: parseJsonSafe(text) };
}

function extractShortRefFromWhatsappLocation(location: string): string | null {
  try {
    const url = new URL(location);
    const textParam = url.searchParams.get("text");
    if (!textParam) return null;
    const decoded = decodeURIComponent(textParam);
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
  const email = `assistant-e2e.${suffix}@origemads.local`;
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
    name: "assistant-e2e tenant",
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
      full_name: "assistant-e2e user",
      tenant_id: tenantId,
      created_at: timestamp,
      updated_at: timestamp,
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
  const { error } = await admin.from("ads").insert({
    id: adId,
    tenant_id: tenantId,
    name: "assistant-e2e ad",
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
  const slug = `assistant-e2e-${rand}`;
  const refCode = `ae2e${rand}`;
  const { error } = await admin.from("tracking_links").insert({
    id,
    tenant_id: tenantId,
    ad_id: adId,
    name: "assistant-e2e link",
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
  if (error) throw new Error(`create tracking_link failed: ${error.message}`);
  return { id, slug };
}

async function main() {
  const missingEnv = parseRequiredEnv();
  if (missingEnv.length > 0) {
    console.log(JSON.stringify({ status: "SKIPPED_ENV", missing: missingEnv }, null, 2));
    process.exit(0);
  }

  const checks: Check[] = [];
  addCheck(checks, "assistant_e2e_env_present", "PASS", "env crítica presente");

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

  addCheck(checks, "assistant_e2e_smoke_tenant_ready", "PASS", "tenant smoke isolado criado", {
    tenant_id: tenantId,
    user_id: userId,
  });
  addCheck(checks, "assistant_e2e_tracking_link_ready", "PASS", "tracking_link whatsapp smoke criado", {
    tracking_link_id: link.id,
    slug: link.slug,
  });

  const login = await anon.auth.signInWithPassword({ email, password });
  const bearer = login.data.session?.access_token ?? null;
  if (!bearer) {
    addCheck(checks, "assistant_e2e_receipt_post_ok", "FAIL", "login smoke falhou para obter bearer", {
      error: login.error?.message ?? "no session",
    });
    printChecksAndExit(checks, 1);
  }

  const click = await fetchNoRedirect(`${APP_ORIGIN}/r/${link.slug}`);
  const location = click.location ?? "";

  if (!location.startsWith("https://wa.me/")) {
    addCheck(
      checks,
      "assistant_e2e_redirect_created_short_ref",
      "FAIL",
      "redirect não apontou para wa.me, abortando extração de short_ref",
      { status: click.status, location_prefix: location.slice(0, 80) }
    );
    addCheck(
      checks,
      "assistant_e2e_short_ref_extracted_from_wa_text",
      "FAIL",
      "não executado: redirect inválido"
    );
    printChecksAndExit(checks, 1);
  }

  const shortRef = extractShortRefFromWhatsappLocation(location);
  const shortRefOk = typeof shortRef === "string" && /^OA-[A-Z2-9]{5}$/.test(shortRef);
  addCheck(
    checks,
    "assistant_e2e_redirect_created_short_ref",
    shortRefOk && click.status === 302 ? "PASS" : "FAIL",
    shortRefOk && click.status === 302
      ? "redirect wa.me com short_ref detectado no text"
      : "não foi possível validar short_ref no redirect",
    { status: click.status, short_ref: shortRef, location_prefix: location.slice(0, 80) }
  );
  addCheck(
    checks,
    "assistant_e2e_short_ref_extracted_from_wa_text",
    shortRefOk ? "PASS" : "FAIL",
    shortRefOk ? "short_ref extraído do parâmetro text" : "short_ref ausente no text",
    { short_ref: shortRef }
  );
  if (!shortRefOk || !shortRef) {
    printChecksAndExit(checks, 1);
  }

  const sessionRow = await admin
    .from("tracking_sessions")
    .select("id, tenant_id, tracking_id, short_ref")
    .eq("tenant_id", tenantId)
    .eq("short_ref", shortRef)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const trackingId =
    typeof sessionRow.data?.tracking_id === "string" ? sessionRow.data.tracking_id : null;
  addCheck(
    checks,
    "assistant_e2e_tracking_session_found",
    !!sessionRow.data && !!trackingId ? "PASS" : "FAIL",
    !!sessionRow.data && !!trackingId
      ? "tracking_session encontrada para short_ref"
      : "tracking_session ausente",
    {
      session_id: sessionRow.data?.id ?? null,
      tracking_id: trackingId,
      error: sessionRow.error?.message ?? null,
    }
  );
  if (!trackingId) {
    printChecksAndExit(checks, 1);
  }

  const clickEventRow = await admin
    .from("click_events")
    .select("id")
    .eq("tracking_link_id", link.id)
    .contains("metadata", { tracking_id: trackingId })
    .limit(1)
    .maybeSingle();
  addCheck(
    checks,
    "assistant_e2e_click_event_found",
    !!clickEventRow.data ? "PASS" : "FAIL",
    !!clickEventRow.data ? "click_event encontrado" : "click_event ausente",
    { click_event_id: clickEventRow.data?.id ?? null, error: clickEventRow.error?.message ?? null }
  );

  const summary = await buildAssistantSummary({
    supabase: admin,
    tenantId,
    windowHours: Number.isFinite(WINDOW_HOURS) ? Math.floor(WINDOW_HOURS) : 24,
    limit: 10,
  });
  addCheck(
    checks,
    "assistant_e2e_summary_ready",
    summary.status === "ready" ? "PASS" : "FAIL",
    summary.status === "ready" ? "summary pronto" : "summary não ficou ready",
    { summary_status: summary.status, item_count: summary.items.length }
  );
  const summaryItem = summary.items.find((item) => item.shortRef === shortRef);
  const summaryContainsShortRef = !!summaryItem;
  addCheck(
    checks,
    "assistant_e2e_summary_contains_short_ref",
    summaryContainsShortRef ? "PASS" : "FAIL",
    summaryContainsShortRef ? "summary contém short_ref extraído" : "summary não contém short_ref",
    { short_ref: shortRef, message_preview: summary.messagePreview }
  );
  const preview = summary.messagePreview?.trim() ?? "";
  const hasAllowedCopy =
    preview.includes("abriu seu WhatsApp") || preview.includes("abriram seu WhatsApp");
  const hasForbiddenCopy =
    preview.includes("chegou conversa") ||
    preview.includes("chegaram conversas") ||
    preview.includes("conversa real");
  const summaryCopyOk =
    summary.status === "ready" ? preview.length > 0 && hasAllowedCopy && !hasForbiddenCopy : true;
  addCheck(
    checks,
    "assistant_e2e_summary_copy_uses_whatsapp_opened",
    summaryCopyOk ? "PASS" : "FAIL",
    summaryCopyOk ? "copy do summary preservada" : "copy do summary divergente",
    { message_preview: summary.messagePreview }
  );

  const candidate = buildReceiptPayloadCandidate({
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
    "assistant_e2e_payload_candidate_built",
    candidate.status === "would_call_receipt" ? "PASS" : "FAIL",
    candidate.status === "would_call_receipt"
      ? "payload candidate gerado para venda"
      : "payload candidate não gerou would_call_receipt",
    { candidate_status: candidate.status }
  );
  if (candidate.status !== "would_call_receipt") {
    printChecksAndExit(checks, 1);
  }

  addCheck(
    checks,
    "assistant_e2e_payload_uses_short_ref",
    candidate.receiptPayload.tracking_id === shortRef ? "PASS" : "FAIL",
    candidate.receiptPayload.tracking_id === shortRef
      ? "payload usa short_ref em tracking_id"
      : "payload não usa short_ref em tracking_id",
    { payload_tracking_id: candidate.receiptPayload.tracking_id, short_ref: shortRef }
  );
  const payloadAny = candidate.receiptPayload as Record<string, unknown>;
  const hasNoTenantId = !Object.prototype.hasOwnProperty.call(payloadAny, "tenant_id");
  addCheck(
    checks,
    "assistant_e2e_payload_has_no_tenant_id",
    hasNoTenantId ? "PASS" : "FAIL",
    hasNoTenantId ? "payload sem tenant_id" : "payload contém tenant_id"
  );
  const hasNoUuidTrackingId = candidate.receiptPayload.tracking_id !== trackingId;
  addCheck(
    checks,
    "assistant_e2e_payload_has_no_uuid_tracking_id",
    hasNoUuidTrackingId ? "PASS" : "FAIL",
    hasNoUuidTrackingId ? "payload não usa tracking_id UUID" : "payload usa tracking_id UUID",
    { uuid_tracking_id: trackingId, payload_tracking_id: candidate.receiptPayload.tracking_id }
  );

  const adaptedExternalOrderId = candidate.receiptPayload.external_order_id.startsWith("assistant-e2e:")
    ? candidate.receiptPayload.external_order_id
    : candidate.receiptPayload.external_order_id.replace(/^assistant:/, "assistant-e2e:");
  const externalPrefixOk = adaptedExternalOrderId.startsWith("assistant-e2e:");
  addCheck(
    checks,
    "assistant_e2e_external_order_id_is_smoke_prefixed",
    externalPrefixOk ? "PASS" : "FAIL",
    externalPrefixOk ? "external_order_id prefixado para smoke" : "external_order_id sem prefixo smoke",
    {
      original: candidate.receiptPayload.external_order_id,
      adapted: adaptedExternalOrderId,
    }
  );

  const receiptPayload = {
    tracking_id: candidate.receiptPayload.tracking_id,
    revenue: candidate.receiptPayload.revenue,
    currency: candidate.receiptPayload.currency,
    external_order_id: adaptedExternalOrderId,
    notes: candidate.receiptPayload.notes ?? "Origem Assistant Core",
  };

  const firstPost = await postJson(`${APP_ORIGIN}/api/receipt`, bearer, receiptPayload);
  const firstOk = firstPost.status === 200 && firstPost.json?.ok === true;
  addCheck(
    checks,
    "assistant_e2e_receipt_post_ok",
    firstOk ? "PASS" : "FAIL",
    firstOk ? "primeiro POST /api/receipt OK" : "primeiro POST /api/receipt falhou",
    { status: firstPost.status, response: firstPost.json }
  );
  if (!firstOk) {
    printChecksAndExit(checks, 1);
  }

  const eventRows = await admin
    .from("tracking_events")
    .select("id, tracking_id, provider, unique_external_id")
    .eq("tenant_id", tenantId)
    .eq("unique_external_id", adaptedExternalOrderId);
  const eventCount = eventRows.data?.length ?? 0;
  const eventRow = eventRows.data?.[0];
  addCheck(
    checks,
    "assistant_e2e_tracking_event_created",
    eventCount >= 1 && eventRow?.provider === "receipt" ? "PASS" : "FAIL",
    eventCount >= 1 && eventRow?.provider === "receipt"
      ? "tracking_event provider=receipt criado"
      : "tracking_event receipt ausente",
    { event_count: eventCount, provider: eventRow?.provider ?? null, error: eventRows.error?.message ?? null }
  );

  const orderRows = await admin
    .from("orders")
    .select("id, tracking_id, order_id")
    .eq("tenant_id", tenantId)
    .eq("order_id", adaptedExternalOrderId);
  const orderCount = orderRows.data?.length ?? 0;
  const orderRow = orderRows.data?.[0];
  addCheck(
    checks,
    "assistant_e2e_order_created",
    orderCount >= 1 ? "PASS" : "FAIL",
    orderCount >= 1 ? "order canônica criada" : "order canônica ausente",
    { order_count: orderCount, order_id: orderRow?.order_id ?? null, error: orderRows.error?.message ?? null }
  );

  const normalizedOk =
    !!eventRow?.tracking_id &&
    !!orderRow?.tracking_id &&
    eventRow.tracking_id === trackingId &&
    orderRow.tracking_id === trackingId &&
    eventRow.tracking_id !== shortRef;
  addCheck(
    checks,
    "assistant_e2e_tracking_id_normalized",
    normalizedOk ? "PASS" : "FAIL",
    normalizedOk ? "tracking_id normalizado para UUID em order/event" : "tracking_id não normalizado como esperado",
    {
      expected_tracking_id: trackingId,
      event_tracking_id: eventRow?.tracking_id ?? null,
      order_tracking_id: orderRow?.tracking_id ?? null,
      short_ref: shortRef,
    }
  );

  const secondPost = await postJson(`${APP_ORIGIN}/api/receipt`, bearer, receiptPayload);
  const duplicateReturned =
    secondPost.status === 200 &&
    (secondPost.json?.duplicate === true ||
      (secondPost.json?.ok === true &&
        secondPost.json?.receipt === true &&
        secondPost.json?.idempotency_key === adaptedExternalOrderId));
  addCheck(
    checks,
    "assistant_e2e_duplicate_returned",
    duplicateReturned ? "PASS" : "FAIL",
    duplicateReturned ? "retry retornou comportamento idempotente" : "retry não retornou idempotência esperada",
    { status: secondPost.status, response: secondPost.json }
  );

  const eventRowsAfter = await admin
    .from("tracking_events")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("unique_external_id", adaptedExternalOrderId);
  const orderRowsAfter = await admin
    .from("orders")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("order_id", adaptedExternalOrderId);

  addCheck(
    checks,
    "assistant_e2e_duplicate_no_second_order",
    (orderRowsAfter.data?.length ?? 0) === 1 ? "PASS" : "FAIL",
    (orderRowsAfter.data?.length ?? 0) === 1
      ? "retry não criou segunda order"
      : "retry criou ordem duplicada",
    { order_count_after_retry: orderRowsAfter.data?.length ?? 0 }
  );
  addCheck(
    checks,
    "assistant_e2e_duplicate_no_second_event",
    (eventRowsAfter.data?.length ?? 0) === 1 ? "PASS" : "FAIL",
    (eventRowsAfter.data?.length ?? 0) === 1
      ? "retry não criou segundo tracking_event"
      : "retry criou tracking_event duplicado",
    { event_count_after_retry: eventRowsAfter.data?.length ?? 0 }
  );

  // Guardrails against previously mentioned read-only examples.
  const prohibitedMatch =
    shortRef === "OA-6C23A" ||
    trackingId === "fce75fec-5e35-4c2b-aea5-b7fa6418f528" ||
    tenantId === "319e0cb8-e036-4d2f-9f73-711a187c5446";
  addCheck(
    checks,
    "assistant_e2e_isolated_from_known_examples",
    prohibitedMatch ? "FAIL" : "PASS",
    prohibitedMatch
      ? "smoke reutilizou dado proibido de validação anterior"
      : "smoke usou dados isolados próprios",
    { tenant_id: tenantId, short_ref: shortRef, tracking_id: trackingId }
  );

  const failed = checks.some((check) => check.status === "FAIL");
  printChecksAndExit(checks, failed ? 1 : 0);
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`FAIL unhandled - ${message}`);
  process.exit(1);
});
