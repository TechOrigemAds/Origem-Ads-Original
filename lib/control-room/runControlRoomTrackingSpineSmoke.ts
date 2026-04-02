import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SmokeTrackingRunCheck, SmokeTrackingRunResult } from "@/components/dev/types";

type JsonRecord = Record<string, unknown>;

type SmokeContext = {
  appUrl: string;
};

function nowIso() {
  return new Date().toISOString();
}

function getEnv(name: string): string {
  return String(process.env[name] ?? "").trim();
}

function getSupabaseEnv() {
  return {
    supabaseUrl: getEnv("NEXT_PUBLIC_SUPABASE_URL") || getEnv("SUPABASE_URL"),
    anonKey:
      getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
      getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    serviceRoleKey: getEnv("SUPABASE_SERVICE_ROLE_KEY"),
  };
}

function getCronSecret() {
  return getEnv("CRON_SECRET") || getEnv("VERCEL_CRON_SECRET") || getEnv("CONTROL_ROOM_SECRET");
}

function getVercelAutomationBypassSecret() {
  return getEnv("VERCEL_AUTOMATION_BYPASS_SECRET");
}

function assertRequiredEnv() {
  const { supabaseUrl, anonKey, serviceRoleKey } = getSupabaseEnv();
  const missing = [
    ["NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL", supabaseUrl],
    ["NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", anonKey],
    ["SUPABASE_SERVICE_ROLE_KEY", serviceRoleKey],
  ]
    .filter(([, value]) => !value)
    .map(([label]) => label);

  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(", ")}`);
  }

  return { supabaseUrl, anonKey, serviceRoleKey };
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = new Headers(options.headers ?? {});
    const bypassSecret = getVercelAutomationBypassSecret();
    if (bypassSecret) {
      headers.set("x-vercel-protection-bypass", bypassSecret);
    }

    return await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timeout);
  }
}

function buildCheck(name: string, ok: boolean, details: JsonRecord | null = null): SmokeTrackingRunCheck {
  return { name, ok, details };
}

function truncateText(value: string | null, maxChars = 320) {
  if (!value) return null;
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.length <= maxChars ? normalized : `${normalized.slice(0, maxChars)}...`;
}

function extractTrackingIdFromLocation(location: string) {
  try {
    const url = new URL(location);
    const trackingId = url.searchParams.get("tracking_id");
    return trackingId && trackingId.trim() ? trackingId.trim() : null;
  } catch {
    return null;
  }
}

function createSmokeCredentials() {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    email: `smoke.spine.${suffix}@origemads.local`,
    password: `Tmp!${Date.now()}Aa`,
  };
}

async function ensureTenantForUser(admin: SupabaseClient, userId: string, email: string) {
  const existingTenant = await admin
    .from("tenants")
    .select("id")
    .eq("owner_id", userId)
    .limit(1)
    .maybeSingle();

  if (existingTenant.error) {
    throw new Error(`resolve tenant failed: ${existingTenant.error.message}`);
  }

  if (existingTenant.data?.id) {
    return existingTenant.data.id as string;
  }

  const tenantId = randomUUID();
  const createdAt = nowIso();

  const insertTenant = await admin.from("tenants").insert({
    id: tenantId,
    name: "Smoke Tracking Spine",
    email,
    owner_id: userId,
    created_at: createdAt,
  });

  if (insertTenant.error) {
    throw new Error(`create tenant failed: ${insertTenant.error.message}`);
  }

  return tenantId;
}

async function bindUserToTenant(
  admin: SupabaseClient,
  params: { userId: string; tenantId: string; email: string }
) {
  const { userId, tenantId, email } = params;
  const timestamp = nowIso();

  const profile = await admin.from("users_profile").upsert(
    {
      user_id: userId,
      email,
      full_name: "Smoke Spine User",
      tenant_id: tenantId,
      created_at: timestamp,
      updated_at: timestamp,
    },
    { onConflict: "user_id" }
  );

  if (profile.error) {
    throw new Error(`users_profile upsert failed: ${profile.error.message}`);
  }

  const member = await admin.from("tenant_members").upsert(
    {
      tenant_id: tenantId,
      user_id: userId,
      role: "owner",
      is_default: true,
    },
    { onConflict: "tenant_id,user_id" }
  );

  if (member.error) {
    throw new Error(`tenant_members upsert failed: ${member.error.message}`);
  }
}

async function createSmokeActor(admin: SupabaseClient, anon: SupabaseClient) {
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

  return {
    tenantId,
    userId,
    email: credentials.email,
    bearer: login.data.session.access_token,
  };
}

async function seedBaseData(admin: SupabaseClient, tenantId: string) {
  const now = nowIso();
  const adId = randomUUID();
  const trackingLinkId = randomUUID();
  const slug = `smoke-radar-${Date.now().toString(36)}`;
  const refCode = `smk${Date.now().toString(36).slice(-9)}`;

  const adResult = await admin
    .from("ads")
    .upsert(
      {
        id: adId,
        tenant_id: tenantId,
        name: "Smoke Ad Radar",
        destination_url: "https://example.com/smoke",
        ad_spend: 50,
        platform: "meta",
        created_at: now,
      },
      { onConflict: "id" }
    )
    .select("id")
    .single();

  if (adResult.error) {
    throw new Error(`seed ads failed: ${adResult.error.message}`);
  }

  const linkResult = await admin
    .from("tracking_links")
    .upsert(
      {
        id: trackingLinkId,
        tenant_id: tenantId,
        name: "Smoke Tracking Link",
        slug,
        destination_type: "url",
        destination_url: "https://example.com/smoke",
        ad_id: adId,
        active: true,
        ref_code: refCode,
        link_code: refCode,
        channel: "meta",
        created_at: now,
        updated_at: now,
      },
      { onConflict: "id" }
    )
    .select("id")
    .single();

  if (linkResult.error) {
    throw new Error(`seed tracking_links failed: ${linkResult.error.message}`);
  }

  return { tenantId, adId, trackingLinkId };
}

async function countRecent(admin: SupabaseClient, table: string, tenantId: string, adId: string, sinceIso: string) {
  const result = await admin
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .gte("created_at", sinceIso);

  if (result.error) {
    throw new Error(`${table} count failed: ${result.error.message}`);
  }

  return result.count ?? 0;
}

function finalizeRun(
  startedAt: string,
  appUrl: string,
  checks: SmokeTrackingRunCheck[],
  status: SmokeTrackingRunResult["status"],
  message: string
): SmokeTrackingRunResult {
  const finishedAt = nowIso();
  return {
    status,
    startedAt,
    finishedAt,
    durationMs: new Date(finishedAt).getTime() - new Date(startedAt).getTime(),
    appUrl,
    message,
    checks,
  };
}

export async function runControlRoomTrackingSpineSmoke(
  context: SmokeContext
): Promise<SmokeTrackingRunResult> {
  const startedAt = nowIso();
  const checks: SmokeTrackingRunCheck[] = [];

  try {
    const { supabaseUrl, anonKey, serviceRoleKey } = assertRequiredEnv();
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const anon = createClient(supabaseUrl, anonKey);
    const smokeActor = await createSmokeActor(admin, anon);
    const seed = await seedBaseData(admin, smokeActor.tenantId);

    const trackResponse = await fetchWithTimeout(
      `${context.appUrl}/api/track/${seed.adId}?utm_source=smoke&utm_campaign=control-room`,
      { method: "GET", redirect: "manual" },
      20000
    );

    const redirectLocation = trackResponse.headers.get("location") || "";
    const trackingId = extractTrackingIdFromLocation(redirectLocation);

    if (!trackingId) {
      checks.push(
        buildCheck("tracking_redirect_has_tracking_id", false, {
          status: trackResponse.status,
          location: redirectLocation || null,
          body_preview_280: truncateText(await trackResponse.text(), 280),
        })
      );
      throw new Error("Track failed: redirect without tracking_id.");
    }

    checks.push(buildCheck("tracking_redirect_has_tracking_id", true, { tracking_id: trackingId }));

    const sessionLookup = await admin
      .from("tracking_sessions")
      .select("id")
      .eq("tenant_id", seed.tenantId)
      .eq("ad_id", seed.adId)
      .eq("tracking_id", trackingId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sessionLookup.error || !sessionLookup.data) {
      checks.push(buildCheck("tracking_session_persisted", false, { reason: sessionLookup.error?.message || "not_found" }));
      throw new Error(`tracking_sessions lookup failed: ${sessionLookup.error?.message || "not found"}`);
    }
    checks.push(buildCheck("tracking_session_persisted", true, { tracking_session_id: sessionLookup.data.id }));

    const clickLookup = await admin
      .from("click_events")
      .select("id")
      .eq("tenant_id", seed.tenantId)
      .eq("tracking_link_id", seed.trackingLinkId)
      .eq("ad_id", seed.adId)
      .eq("metadata->>tracking_id", trackingId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clickLookup.error || !clickLookup.data) {
      checks.push(buildCheck("click_event_persisted", false, { reason: clickLookup.error?.message || "not_found" }));
      throw new Error(`click_events lookup failed: ${clickLookup.error?.message || "not found"}`);
    }
    checks.push(buildCheck("click_event_persisted", true, { click_event_id: clickLookup.data.id }));

    const uniqueExternalId = `smoke-${trackingId}`;
    const saleResponse = await fetchWithTimeout(
      `${context.appUrl}/api/sale`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${smokeActor.bearer}`,
        },
        body: JSON.stringify({
          tracking_id: trackingId,
          ad_id: seed.adId,
          revenue: 123.45,
          unique_external_id: uniqueExternalId,
          outcome_source: "control_room_smoke_test",
        }),
      },
      30000
    );

    const salePayload = (await parseJsonSafe(saleResponse)) as JsonRecord | null;
    if (!saleResponse.ok) {
      checks.push(buildCheck("sale_api_ok", false, { status: saleResponse.status, payload: salePayload }));
      throw new Error(`sale API failed: ${saleResponse.status}`);
    }
    checks.push(buildCheck("sale_api_ok", true, { status: saleResponse.status }));

    const orderLookup = await admin
      .from("orders")
      .select("id, external_order_id")
      .eq("tenant_id", seed.tenantId)
      .in("order_id", [uniqueExternalId, `trk:${trackingId}`])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (orderLookup.error || !orderLookup.data) {
      checks.push(buildCheck("order_persisted", false, { reason: orderLookup.error?.message || "not_found" }));
      throw new Error(`orders lookup failed: ${orderLookup.error?.message || "not found"}`);
    }
    checks.push(buildCheck("order_persisted", true, { order_id: orderLookup.data.id }));

    const expectedExternalOrderId = `trk:${trackingId}`;
    if (orderLookup.data.external_order_id !== expectedExternalOrderId) {
      checks.push(
        buildCheck("contract_external_order_id_trk", false, {
          expected: expectedExternalOrderId,
          actual: orderLookup.data.external_order_id ?? null,
        })
      );
      throw new Error("contract external_order_id violated");
    }
    checks.push(buildCheck("contract_external_order_id_trk", true, { external_order_id: orderLookup.data.external_order_id }));

    const cronSecret = getCronSecret();
    const cronHeaders = cronSecret ? { Authorization: `Bearer ${cronSecret}` } : undefined;
    const attributionResponse = await fetchWithTimeout(
      `${context.appUrl}/api/cron/attribution?tenant_id=${seed.tenantId}&limit=1000`,
      { method: "GET", headers: cronHeaders },
      45000
    );

    const attributionPayload = (await parseJsonSafe(attributionResponse)) as JsonRecord | null;
    if (!attributionResponse.ok) {
      checks.push(buildCheck("attribution_runner_ok", false, { status: attributionResponse.status, payload: attributionPayload }));
      throw new Error(`attribution cron failed: ${attributionResponse.status}`);
    }
    checks.push(buildCheck("attribution_runner_ok", true, { status: attributionResponse.status }));

    const attributionLookup = await admin
      .from("attribution_results")
      .select("id")
      .eq("tenant_id", seed.tenantId)
      .eq("order_id", orderLookup.data.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (attributionLookup.error || !attributionLookup.data) {
      checks.push(buildCheck("attribution_result_persisted", false, { reason: attributionLookup.error?.message || "not_found" }));
      throw new Error(`attribution_results lookup failed: ${attributionLookup.error?.message || "not found"}`);
    }
    checks.push(buildCheck("attribution_result_persisted", true, { attribution_result_id: attributionLookup.data.id }));

    const botWindowStart = nowIso();
    const blockedSessionsBefore = await countRecent(admin, "tracking_sessions", seed.tenantId, seed.adId, botWindowStart);
    const blockedClicksBefore = await countRecent(admin, "click_events", seed.tenantId, seed.adId, botWindowStart);

    const blockedTrackResponse = await fetchWithTimeout(
      `${context.appUrl}/api/track/${seed.adId}?utm_source=smoke&utm_campaign=blocked`,
      {
        method: "GET",
        redirect: "manual",
        headers: { "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" },
      },
      20000
    );

    const blockedSessionsAfter = await countRecent(admin, "tracking_sessions", seed.tenantId, seed.adId, botWindowStart);
    const blockedClicksAfter = await countRecent(admin, "click_events", seed.tenantId, seed.adId, botWindowStart);

    const blockedSessionDelta = blockedSessionsAfter - blockedSessionsBefore;
    const blockedClickDelta = blockedClicksAfter - blockedClicksBefore;

    if (blockedSessionDelta !== 0 || blockedClickDelta !== 0) {
      checks.push(
        buildCheck("contract_blocked_track_no_orphan_writes", false, {
          blocked_track_status: blockedTrackResponse.status,
          blocked_session_delta: blockedSessionDelta,
          blocked_click_delta: blockedClickDelta,
        })
      );
      throw new Error("blocked track contract violated");
    }
    checks.push(buildCheck("contract_blocked_track_no_orphan_writes", true, { blocked_track_status: blockedTrackResponse.status }));

    const radarResponse = await fetchWithTimeout(
      `${context.appUrl}/api/radar`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${smokeActor.bearer}` },
      },
      30000
    );

    const radarPayload = (await parseJsonSafe(radarResponse)) as JsonRecord | null;
    if (!radarResponse.ok) {
      checks.push(buildCheck("radar_api_ok", false, { status: radarResponse.status, payload: radarPayload }));
      throw new Error(`radar API failed: ${radarResponse.status}`);
    }
    checks.push(buildCheck("radar_api_ok", true, { status: radarResponse.status }));

    const radarRows = Array.isArray((radarPayload as { radar?: unknown[] } | null)?.radar)
      ? ((radarPayload as { radar?: unknown[] }).radar ?? [])
      : [];

    const overviewResponse = await fetchWithTimeout(
      `${context.appUrl}/api/dashboard/overview`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${smokeActor.bearer}` },
      },
      30000
    );

    const overviewPayload = (await parseJsonSafe(overviewResponse)) as { summary?: { total_ads?: number } } | null;
    const overviewTotalAds = Number(overviewPayload?.summary?.total_ads ?? 0);

    if (overviewResponse.ok && overviewTotalAds > 0 && radarRows.length === 0) {
      checks.push(
        buildCheck("contract_radar_not_silent_when_serving_has_data", false, {
          overview_total_ads: overviewTotalAds,
          radar_rows_count: radarRows.length,
        })
      );
      throw new Error("radar empty with serving data");
    }

    checks.push(
      buildCheck("contract_radar_not_silent_when_serving_has_data", true, {
        overview_total_ads: overviewTotalAds,
        radar_rows_count: radarRows.length,
      })
    );

    return finalizeRun(
      startedAt,
      context.appUrl,
      checks,
      "PASS",
      `Smoke do tracking spine concluído com ${checks.length} checks válidos.`
    );
  } catch (error) {
    if (checks.length === 0) {
      checks.push(buildCheck("smoke_bootstrap", false, { reason: error instanceof Error ? error.message : "unknown" }));
    }

    return finalizeRun(
      startedAt,
      context.appUrl,
      checks,
      "CRITICAL",
      error instanceof Error ? error.message : "Smoke tracking failed."
    );
  }
}
