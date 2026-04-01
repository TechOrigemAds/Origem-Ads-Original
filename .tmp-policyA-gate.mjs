import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

dotenv.config({ path: ".env.local" });

const baseUrl = "http://localhost:3000";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !serviceKey || !anonKey) throw new Error("Missing Supabase envs for validation");

const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
const anon = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });

const evidence = { setup: {}, scenarios: {}, db: {}, failures: [] };
const fail = (step, detail) => evidence.failures.push({ step, detail });

async function api(path, { method = "GET", token, tenantId, body } = {}) {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (tenantId) headers["x-tenant-id"] = tenantId;
  if (body != null) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body != null ? JSON.stringify(body) : undefined, redirect: "manual" });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, ok: res.ok, headers: Object.fromEntries(res.headers.entries()), json };
}

async function countActiveOperational(tenantId) {
  const { count, error } = await admin.from("tracking_links").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("active", true).is("archived_at", null);
  if (error) throw new Error(`countActiveOperational error: ${error.message}`);
  return count || 0;
}

const now = Date.now();
let tenantId = crypto.randomUUID();
const email = `policya.gate.${now}@example.com`;
const password = `Gate!${now}Aa`;
const adId = crypto.randomUUID();

const createdUser = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (createdUser.error || !createdUser.data.user) throw new Error(`createUser failed: ${createdUser.error?.message}`);
const userId = createdUser.data.user.id;

const ownerTenant = await admin.from("tenants").select("id").eq("owner_id", userId).maybeSingle();
if (ownerTenant.error) throw new Error(`owner tenant query failed: ${ownerTenant.error.message}`);
if (ownerTenant.data?.id) {
  tenantId = ownerTenant.data.id;
} else {
  const tenantInsert = await admin.from("tenants").insert({ id: tenantId, name: `Policy A Gate ${now}`, owner_id: userId }).select("id,name,owner_id").single();
  if (tenantInsert.error) throw new Error(`tenant insert failed: ${tenantInsert.error.message}`);
}

await admin.from("tenant_members").upsert({ tenant_id: tenantId, user_id: userId, role: "owner", is_default: true }, { onConflict: "tenant_id,user_id" });
await admin.from("users_profile").upsert({ user_id: userId, email, tenant_id: tenantId });

const adInsert = await admin.from("ads").insert({ id: adId, tenant_id: tenantId, name: `Gate Ad ${now}`, destination_url: "https://example.com/landing", platform: "meta" }).select("id").single();
if (adInsert.error) throw new Error(`ad insert failed: ${adInsert.error.message}`);

const signIn = await anon.auth.signInWithPassword({ email, password });
if (signIn.error || !signIn.data.session?.access_token) throw new Error(`signIn failed: ${signIn.error?.message}`);
const token = signIn.data.session.access_token;

const create1 = await api("/api/tracking-links", { method: "POST", token, tenantId, body: { name: "Origem A", destination_type: "url", destination_url: "https://example.com/oferta-a", ad_id: adId, utm_source: "meta", utm_campaign: "gate-policy-a" } });
const link1 = create1.json?.item;
const list1 = await api("/api/tracking-links", { token, tenantId });
const list1Items = Array.isArray(list1.json?.items) ? list1.json.items : [];
const inList1 = list1Items.some((x) => x.id === link1?.id);

const preHistoryClick = await admin.from("click_events").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("tracking_link_id", link1.id);
const preHistoryCount = preHistoryClick.count || 0;

const rActive = await api(`/r/${link1.slug}?utm_source=meta&utm_campaign=gate-before-deactivate`);
const rActiveLocation = rActive.headers.location || null;
const trackIdFromR = rActiveLocation ? new URL(rActiveLocation).searchParams.get("tracking_id") : null;

const postHistoryClick = await admin.from("click_events").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("tracking_link_id", link1.id);
const postHistorySessions = await admin.from("tracking_sessions").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("tracking_id", trackIdFromR || "__none__");

const deactivate1 = await api(`/api/tracking-links/${link1.id}`, { method: "PATCH", token, tenantId, body: { action: "deactivate" } });
const listAfterDeactivate = await api("/api/tracking-links", { token, tenantId });
const allAfterDeactivate = Array.isArray(listAfterDeactivate.json?.items) ? listAfterDeactivate.json.items : [];
const visibleAfterDeactivate = allAfterDeactivate.filter((x) => x.archived_at == null);
const link1VisibleMain = visibleAfterDeactivate.some((x) => x.id === link1.id);
const activeCountAfterDeactivate = await countActiveOperational(tenantId);

const create2 = await api("/api/tracking-links", { method: "POST", token, tenantId, body: { name: "Origem B", destination_type: "url", destination_url: "https://example.com/oferta-b", utm_source: "meta" } });
const link2 = create2.json?.item;

const reactivateWithSlot = await api(`/api/tracking-links/${link1.id}`, { method: "PATCH", token, tenantId, body: { action: "reactivate" } });
const deactivate2 = await api(`/api/tracking-links/${link1.id}`, { method: "PATCH", token, tenantId, body: { action: "deactivate" } });
const create3 = await api("/api/tracking-links", { method: "POST", token, tenantId, body: { name: "Origem C", destination_type: "url", destination_url: "https://example.com/oferta-c", utm_source: "meta" } });

const rInactive = await api(`/r/${link1.slug}`);
const trackAdCall = await api(`/api/track/${adId}`);
const trackLocation = trackAdCall.headers.location || null;
const trackTrackingId = trackLocation ? new URL(trackLocation).searchParams.get("tracking_id") : null;

const adLinks = await admin.from("tracking_links").select("id,ad_id,active,archived_at,created_at").eq("tenant_id", tenantId).eq("ad_id", adId).order("created_at", { ascending: false });

const extraCreates = [];
for (let i = 0; i < 8; i++) {
  const extra = await api("/api/tracking-links", { method: "POST", token, tenantId, body: { name: `Origem Extra ${i + 1}`, destination_type: "url", destination_url: `https://example.com/oferta-extra-${i + 1}`, utm_source: "meta" } });
  extraCreates.push({ status: extra.status, ok: extra.ok, code: extra.json?.code || null });
}

const activeBeforeNoSlotReactivate = await countActiveOperational(tenantId);
const reactivateNoSlot = await api(`/api/tracking-links/${link1.id}`, { method: "PATCH", token, tenantId, body: { action: "reactivate" } });
const listFinal = await api("/api/tracking-links", { token, tenantId });
const finalItems = Array.isArray(listFinal.json?.items) ? listFinal.json.items : [];
const finalVisible = finalItems.filter((x) => x.archived_at == null);

const linksSnapshot = await admin.from("tracking_links").select("id,tenant_id,slug,active,archived_at,created_at,ad_id").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(20);
const clickCountFinal = await admin.from("click_events").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("tracking_link_id", link1.id);
const sessionsForR = await admin.from("tracking_sessions").select("id,tracking_id,ad_id,created_at").eq("tenant_id", tenantId).eq("tracking_id", trackIdFromR || "__none__").limit(5);
const attributionByAd = await admin.from("attribution_results").select("id,tenant_id,external_ad_id,created_at").eq("tenant_id", tenantId).eq("external_ad_id", adId).limit(5);
const postTrackSessions = await admin.from("tracking_sessions").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("tracking_id", trackTrackingId || "__none__");

evidence.setup = { tenantId, userId, adId, link1Id: link1?.id || null, link1Slug: link1?.slug || null, link2Id: link2?.id || null, link3Id: create3.json?.item?.id || null };
evidence.scenarios = {
  create_link_active: { status: create1.status, ok: create1.ok },
  list_contains_created: { status: list1.status, contains: inList1, total: list1Items.length },
  deactivate_link: { status: deactivate1.status, ok: deactivate1.ok, active: deactivate1.json?.item?.active ?? null, archived_at: deactivate1.json?.item?.archived_at ?? null },
  hidden_in_main_list_after_deactivate: { status: listAfterDeactivate.status, visible_total: visibleAfterDeactivate.length, contains_in_visible: link1VisibleMain },
  slot_freed_after_deactivate: { active_operational_count: activeCountAfterDeactivate },
  reactivate_with_slot: { status: reactivateWithSlot.status, ok: reactivateWithSlot.ok, active: reactivateWithSlot.json?.item?.active ?? null, archived_at: reactivateWithSlot.json?.item?.archived_at ?? null },
  create_new_using_freed_slot: { status: create3.status, ok: create3.ok },
  public_route_inactive_blocked: { status: rInactive.status, ok: rInactive.ok, error: rInactive.json?.error || null },
  api_track_not_reuse_inactive: { status: trackAdCall.status, ok: trackAdCall.ok, location_has_tracking_id: Boolean(trackTrackingId), latest_ad_link_id: adLinks.data?.[0]?.id || null, reused_old_inactive: adLinks.data?.[0]?.id === link1?.id },
  reactivate_without_slot: { status: reactivateNoSlot.status, ok: reactivateNoSlot.ok, code: reactivateNoSlot.json?.code || null, error: reactivateNoSlot.json?.error || null, active_before_attempt: activeBeforeNoSlotReactivate },
};
evidence.db = {
  r_active_call: { status: rActive.status, location_has_tracking_id: Boolean(trackIdFromR), tracking_id: trackIdFromR },
  history_preservation: { click_count_before: preHistoryCount, click_count_after: postHistoryClick.count || 0, click_count_final: clickCountFinal.count || 0, session_for_original_tracking_id: postHistorySessions.count || 0, sessions_rows: sessionsForR.data || [] },
  api_track_session_created: { tracking_id: trackTrackingId, sessions_count: postTrackSessions.count || 0 },
  links_snapshot: linksSnapshot.data || [],
  attribution_for_ad: { rows: attributionByAd.data || [], count: attributionByAd.data?.length || 0 },
  extra_create_statuses: extraCreates,
  final_list: { total_items: finalItems.length, visible_main_items: finalVisible.length },
};

if (!create1.ok) fail("create_active_link", create1);
if (!inList1) fail("list_presence", { listCount: list1Items.length, link1: link1?.id });
if (!deactivate1.ok || deactivate1.json?.item?.active !== false || !deactivate1.json?.item?.archived_at) fail("deactivate", deactivate1);
if (link1VisibleMain) fail("main_list_hide_archived", { link1Id: link1.id });
if (!reactivateWithSlot.ok || reactivateWithSlot.json?.item?.active !== true || reactivateWithSlot.json?.item?.archived_at != null) fail("reactivate_with_slot", reactivateWithSlot);
if (!create3.ok) fail("create_new_with_freed_slot", create3);
if (rInactive.status !== 403) fail("r_inactive_should_403", rInactive);
if (!trackAdCall.ok || !trackTrackingId) fail("api_track_call", trackAdCall);
if (adLinks.error) fail("ad_links_query", adLinks.error);
if (adLinks.data?.[0]?.id === link1?.id) fail("api_track_reused_inactive", adLinks.data?.slice(0, 3));
if (!(reactivateNoSlot.status === 403 && reactivateNoSlot.json?.code === "TRACKING_LINK_LIMIT_REACHED")) fail("reactivate_without_slot_canonical_error", reactivateNoSlot);
if ((postHistoryClick.count || 0) < preHistoryCount) fail("history_click_loss", { pre: preHistoryCount, post: postHistoryClick.count });
if ((clickCountFinal.count || 0) < (postHistoryClick.count || 0)) fail("history_click_loss_final", { post: postHistoryClick.count, final: clickCountFinal.count });

console.log(JSON.stringify(evidence, null, 2));
if (evidence.failures.length > 0) process.exitCode = 2;
