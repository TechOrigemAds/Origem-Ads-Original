import path from "node:path";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(__dirname, "..", ".env.local") });

type CheckStatus = "PASS" | "FAIL" | "SKIPPED_ENV" | "NOT_EXECUTED";
type CheckSeverity = "INFO" | "WARNING" | "BLOQUEADOR_CRITICO";

type CheckKey =
  | "whatsapp_ref_template_preserved_in_seed"
  | "whatsapp_ref_per_click_redirects_to_wa"
  | "whatsapp_ref_per_click_refs_exist"
  | "whatsapp_ref_per_click_refs_different"
  | "whatsapp_ref_per_click_sessions_persisted"
  | "whatsapp_ref_per_click_short_refs_persisted"
  | "whatsapp_ref_per_click_click_events_persisted"
  | "whatsapp_prefill_ref_required_rejects_missing_ref"
  | "whatsapp_prefill_ref_required_accepts_with_ref"
  | "whatsapp_prefill_ref_required_does_not_block_url";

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

async function fetchNoRedirect(
  url: string
): Promise<{ status: number; location: string | null }> {
  const headers: Record<string, string> = {};
  if (VERCEL_BYPASS) headers["x-vercel-protection-bypass"] = VERCEL_BYPASS;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      headers,
      signal: controller.signal,
    });
    return { status: res.status, location: res.headers.get("location") };
  } finally {
    clearTimeout(timeout);
  }
}

async function callTrackingLinksApi(
  bearer: string,
  body: Record<string, unknown>
): Promise<{ status: number; payload: Record<string, unknown> | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${bearer}`,
  };
  if (VERCEL_BYPASS) headers["x-vercel-protection-bypass"] = VERCEL_BYPASS;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${APP_ORIGIN}/api/tracking-links`, {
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
  const email = `smoke.wapp.ref.${suffix}@origemads.local`;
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
    name: "Smoke WhatsApp Ref",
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
      full_name: "Smoke WhatsApp Ref User",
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
    name: "Smoke WhatsApp Ref Ad",
    destination_url: "https://wa.me/5511999990000",
    platform: "meta",
  });
  if (error) throw new Error(`create ad failed: ${error.message}`);
  return adId;
}

async function createSmokeTrackingLink(
  admin: SupabaseClient,
  tenantId: string,
  adId: string
): Promise<{ id: string; slug: string; prefillMessage: string }> {
  const id = randomUUID();
  const rand = Math.random().toString(36).slice(2, 9);
  const slug = `smoke-wapp-ref-${rand}`;
  const refCode = `smk${rand}`;
  const prefillMessage =
    "Olá! Vim pelo anúncio e quero saber mais sobre {ref}.";
  const { error } = await admin.from("tracking_links").insert({
    id,
    tenant_id: tenantId,
    ad_id: adId,
    name: "Smoke WhatsApp Ref Link",
    slug,
    ref_code: refCode,
    link_code: refCode,
    channel: "meta",
    destination_type: "whatsapp",
    phone_number: "5511999990000",
    prefill_message: prefillMessage,
    utm_source: "meta",
    utm_medium: "paid-social",
    active: true,
    created_at: nowIso(),
  });
  if (error) throw new Error(`create tracking_link failed: ${error.message}`);
  return { id, slug, prefillMessage };
}

async function main() {
  const checks: SmokeCheck[] = [];
  const coreKeys: CheckKey[] = [
    "whatsapp_ref_template_preserved_in_seed",
    "whatsapp_ref_per_click_redirects_to_wa",
    "whatsapp_ref_per_click_refs_exist",
    "whatsapp_ref_per_click_refs_different",
    "whatsapp_ref_per_click_sessions_persisted",
    "whatsapp_ref_per_click_short_refs_persisted",
    "whatsapp_ref_per_click_click_events_persisted",
  ];
  const guardKeys: CheckKey[] = [
    "whatsapp_prefill_ref_required_rejects_missing_ref",
    "whatsapp_prefill_ref_required_accepts_with_ref",
    "whatsapp_prefill_ref_required_does_not_block_url",
  ];

  const missingEnv = parseRequiredEnv();
  if (missingEnv.length > 0) {
    for (const key of [...coreKeys, ...guardKeys]) {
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

  const { userId, email, password } = await createSmokeUser(admin);
  const tenantId = await createSmokeTenant(admin, userId, email);
  await bindUserToTenant(admin, userId, tenantId, email);
  const adId = await createSmokeAd(admin, tenantId);
  const link = await createSmokeTrackingLink(admin, tenantId, adId);

  // 1. Template preserved in seed
  const { data: linkRow } = await admin
    .from("tracking_links")
    .select("prefill_message")
    .eq("id", link.id)
    .single();
  const savedPrefill =
    typeof linkRow?.prefill_message === "string" ? linkRow.prefill_message : "";
  const templatePreserved = savedPrefill.includes("{ref}");
  checks.push(
    templatePreserved
      ? makeCheck(
          "whatsapp_ref_template_preserved_in_seed",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "prefill_message salvo contém {ref}",
          { saved_prefill_message: savedPrefill }
        )
      : makeCheck(
          "whatsapp_ref_template_preserved_in_seed",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "prefill_message salvo NÃO contém {ref}",
          { saved_prefill_message: savedPrefill }
        )
  );

  // 2. Two clicks
  const clickUrl = `${APP_ORIGIN}/r/${link.slug}`;
  const click1 = await fetchNoRedirect(clickUrl);
  const click2 = await fetchNoRedirect(clickUrl);
  const loc1 = click1.location ?? "";
  const loc2 = click2.location ?? "";

  // 3. Redirects to wa.me
  const redirectOk =
    click1.status === 302 &&
    click2.status === 302 &&
    loc1.startsWith("https://wa.me/") &&
    loc2.startsWith("https://wa.me/");
  checks.push(
    redirectOk
      ? makeCheck(
          "whatsapp_ref_per_click_redirects_to_wa",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "ambos os cliques retornaram 302 + wa.me",
          {
            click1_status: click1.status,
            click2_status: click2.status,
            loc1_prefix: loc1.slice(0, 60),
            loc2_prefix: loc2.slice(0, 60),
          }
        )
      : makeCheck(
          "whatsapp_ref_per_click_redirects_to_wa",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "redirect 302 + wa.me falhou",
          {
            click1_status: click1.status,
            click2_status: click2.status,
            loc1_prefix: loc1.slice(0, 60),
            loc2_prefix: loc2.slice(0, 60),
          }
        )
  );

  // 4. Extract refs
  const ref1 = loc1 ? extractShortRef(loc1) : null;
  const ref2 = loc2 ? extractShortRef(loc2) : null;
  const refsExist = Boolean(ref1) && Boolean(ref2);
  checks.push(
    refsExist
      ? makeCheck(
          "whatsapp_ref_per_click_refs_exist",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "ref1 e ref2 extraídos com sucesso",
          { ref1, ref2 }
        )
      : makeCheck(
          "whatsapp_ref_per_click_refs_exist",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "uma ou ambas as refs vieram vazias",
          {
            ref1,
            ref2,
            loc1_sample: loc1.slice(0, 120),
            loc2_sample: loc2.slice(0, 120),
          }
        )
  );

  // 5. Refs different
  const refsDifferent = refsExist && ref1 !== ref2;
  checks.push(
    refsDifferent
      ? makeCheck(
          "whatsapp_ref_per_click_refs_different",
          "PASS",
          "BLOQUEADOR_CRITICO",
          "ref1 !== ref2",
          { ref1, ref2 }
        )
      : makeCheck(
          "whatsapp_ref_per_click_refs_different",
          "FAIL",
          "BLOQUEADOR_CRITICO",
          "ref1 === ref2 — regressão de referência fixa detectada",
          { ref1, ref2 }
        )
  );

  if (refsExist) {
    const shortRef1 = ref1!.toUpperCase();
    const shortRef2 = ref2!.toUpperCase();

    // 6. Sessions persisted
    const [sess1, sess2] = await Promise.all([
      admin
        .from("tracking_sessions")
        .select("id, tenant_id, short_ref, tracking_id")
        .eq("tenant_id", tenantId)
        .eq("short_ref", shortRef1)
        .maybeSingle(),
      admin
        .from("tracking_sessions")
        .select("id, tenant_id, short_ref, tracking_id")
        .eq("tenant_id", tenantId)
        .eq("short_ref", shortRef2)
        .maybeSingle(),
    ]);
    const session1Found = Boolean(sess1.data?.id);
    const session2Found = Boolean(sess2.data?.id);
    checks.push(
      session1Found && session2Found
        ? makeCheck(
            "whatsapp_ref_per_click_sessions_persisted",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "tracking_sessions persistidas para ref1 e ref2",
            {
              short_ref_1: shortRef1,
              tracking_id_1: sess1.data?.tracking_id ?? null,
              session_1_id: sess1.data?.id ?? null,
              short_ref_2: shortRef2,
              tracking_id_2: sess2.data?.tracking_id ?? null,
              session_2_id: sess2.data?.id ?? null,
            }
          )
        : makeCheck(
            "whatsapp_ref_per_click_sessions_persisted",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "tracking_session ausente para um ou ambos os cliques",
            {
              short_ref_1: shortRef1,
              session_1_found: session1Found,
              session_1_error: sess1.error?.message ?? null,
              short_ref_2: shortRef2,
              session_2_found: session2Found,
              session_2_error: sess2.error?.message ?? null,
            }
          )
    );

    const shortRefRegex = /^OA-[A-Z2-9]{5}$/;
    const persistedShortRef1 =
      typeof sess1.data?.short_ref === "string" ? sess1.data.short_ref : null;
    const persistedShortRef2 =
      typeof sess2.data?.short_ref === "string" ? sess2.data.short_ref : null;
    const trackingId1 =
      typeof sess1.data?.tracking_id === "string" ? sess1.data.tracking_id : null;
    const trackingId2 =
      typeof sess2.data?.tracking_id === "string" ? sess2.data.tracking_id : null;
    const trackingIdRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const shortRef1Valid = Boolean(
      persistedShortRef1 && shortRefRegex.test(persistedShortRef1)
    );
    const shortRef2Valid = Boolean(
      persistedShortRef2 && shortRefRegex.test(persistedShortRef2)
    );
    const shortRef1Matches = persistedShortRef1 === shortRef1;
    const shortRef2Matches = persistedShortRef2 === shortRef2;
    const trackingId1Valid = Boolean(trackingId1 && trackingIdRegex.test(trackingId1));
    const trackingId2Valid = Boolean(trackingId2 && trackingIdRegex.test(trackingId2));
    const tenant1Ok = sess1.data?.tenant_id === tenantId;
    const tenant2Ok = sess2.data?.tenant_id === tenantId;
    const shortRefsDifferent =
      persistedShortRef1 !== null &&
      persistedShortRef2 !== null &&
      persistedShortRef1 !== persistedShortRef2;

    checks.push(
      shortRef1Valid &&
        shortRef2Valid &&
        shortRef1Matches &&
        shortRef2Matches &&
        tenant1Ok &&
        tenant2Ok &&
        shortRefsDifferent &&
        trackingId1Valid &&
        trackingId2Valid
        ? makeCheck(
            "whatsapp_ref_per_click_short_refs_persisted",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "short_ref exibido no wa.me e persistido por clique com formato OA-XXXXX",
            {
              short_ref_1: shortRef1,
              persisted_short_ref_1: persistedShortRef1,
              tracking_id_1: trackingId1,
              short_ref_2: shortRef2,
              persisted_short_ref_2: persistedShortRef2,
              tracking_id_2: trackingId2,
              regex: "^OA-[A-Z2-9]{5}$",
              tenant_1_ok: tenant1Ok,
              tenant_2_ok: tenant2Ok,
              short_refs_different: shortRefsDifferent,
            }
          )
        : makeCheck(
            "whatsapp_ref_per_click_short_refs_persisted",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "short_ref ausente/inválido ou não distinto por clique",
            {
              short_ref_1: shortRef1,
              persisted_short_ref_1: persistedShortRef1,
              short_ref_1_valid: shortRef1Valid,
              short_ref_1_matches: shortRef1Matches,
              tracking_id_1: trackingId1,
              tracking_id_1_valid_uuid: trackingId1Valid,
              tenant_1_ok: tenant1Ok,
              short_ref_2: shortRef2,
              persisted_short_ref_2: persistedShortRef2,
              short_ref_2_valid: shortRef2Valid,
              short_ref_2_matches: shortRef2Matches,
              tracking_id_2: trackingId2,
              tracking_id_2_valid_uuid: trackingId2Valid,
              tenant_2_ok: tenant2Ok,
              short_refs_different: shortRefsDifferent,
              regex: "^OA-[A-Z2-9]{5}$",
            }
          )
    );

    // 7. Click events persisted
    const { data: clickEvents } = await admin
      .from("click_events")
      .select("id, metadata")
      .eq("tracking_link_id", link.id);
    const rows = Array.isArray(clickEvents) ? clickEvents : [];
    const ce1Found = rows.some(
      (row) =>
        row &&
        typeof row.metadata === "object" &&
        row.metadata !== null &&
        (row.metadata as Record<string, unknown>).tracking_id === trackingId1
    );
    const ce2Found = rows.some(
      (row) =>
        row &&
        typeof row.metadata === "object" &&
        row.metadata !== null &&
        (row.metadata as Record<string, unknown>).tracking_id === trackingId2
    );
    const clickEventHasShortRefAsTrackingId = rows.some((row) => {
      if (!row || typeof row.metadata !== "object" || row.metadata === null) return false;
      const metadataTrackingId = (row.metadata as Record<string, unknown>).tracking_id;
      return (
        metadataTrackingId === shortRef1 ||
        metadataTrackingId === shortRef2 ||
        metadataTrackingId === `trk:${trackingId1}` ||
        metadataTrackingId === `trk:${trackingId2}`
      );
    });
    checks.push(
      ce1Found && ce2Found && !clickEventHasShortRefAsTrackingId
        ? makeCheck(
            "whatsapp_ref_per_click_click_events_persisted",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "click_events persistidos para ref1 e ref2",
            {
              tracking_id_1: trackingId1,
              click_event_1_found: ce1Found,
              tracking_id_2: trackingId2,
              click_event_2_found: ce2Found,
              click_event_has_short_ref_as_tracking_id: clickEventHasShortRefAsTrackingId,
              total_click_events_for_link: rows.length,
            }
          )
        : makeCheck(
            "whatsapp_ref_per_click_click_events_persisted",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "click_event ausente para um ou ambos os cliques",
            {
              tracking_id_1: trackingId1,
              click_event_1_found: ce1Found,
              tracking_id_2: trackingId2,
              click_event_2_found: ce2Found,
              click_event_has_short_ref_as_tracking_id: clickEventHasShortRefAsTrackingId,
              total_click_events_for_link: rows.length,
            }
          )
    );
  } else {
    checks.push(
      makeCheck(
        "whatsapp_ref_per_click_sessions_persisted",
        "NOT_EXECUTED",
        "BLOQUEADOR_CRITICO",
        "não executado: refs vazias no passo anterior",
        {}
      )
    );
    checks.push(
      makeCheck(
        "whatsapp_ref_per_click_short_refs_persisted",
        "NOT_EXECUTED",
        "BLOQUEADOR_CRITICO",
        "não executado: refs vazias no passo anterior",
        {}
      )
    );
    checks.push(
      makeCheck(
        "whatsapp_ref_per_click_click_events_persisted",
        "NOT_EXECUTED",
        "BLOQUEADOR_CRITICO",
        "não executado: refs vazias no passo anterior",
        {}
      )
    );
  }

  // --- Backend guard checks (POST /api/tracking-links) ---
  let bearer: string | null = null;
  if (ANON_KEY) {
    const anon = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    });
    const login = await anon.auth.signInWithPassword({ email, password });
    bearer = login.data.session?.access_token ?? null;
  }

  if (!ANON_KEY || !bearer) {
    for (const key of guardKeys) {
      checks.push(
        makeCheck(
          key,
          "SKIPPED_ENV",
          "BLOQUEADOR_CRITICO",
          "ANON_KEY ausente ou login falhou; guard checks ignorados",
          {
            anon_key_present: Boolean(ANON_KEY),
            bearer_obtained: Boolean(bearer),
          }
        )
      );
    }
  } else {
    // 8. Guard rejects WhatsApp without {ref}
    const rejectResult = await callTrackingLinksApi(bearer, {
      name: "Smoke Guard No Ref",
      destination_type: "whatsapp",
      phone_number: "5511999990000",
      prefill_message: "Olá! Vim pelo anúncio mas sem chave de rastreio.",
      utm_source: "meta",
      utm_medium: "paid-social",
    });
    const rejectOk =
      rejectResult.status === 400 &&
      rejectResult.payload?.code === "WHATSAPP_PREFILL_REF_REQUIRED";
    checks.push(
      rejectOk
        ? makeCheck(
            "whatsapp_prefill_ref_required_rejects_missing_ref",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "POST sem {ref} rejeitado com 400 + WHATSAPP_PREFILL_REF_REQUIRED",
            {
              status: rejectResult.status,
              code: rejectResult.payload?.code ?? null,
              error: rejectResult.payload?.error ?? null,
            }
          )
        : makeCheck(
            "whatsapp_prefill_ref_required_rejects_missing_ref",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "POST sem {ref} não foi rejeitado corretamente",
            {
              status: rejectResult.status,
              code: rejectResult.payload?.code ?? null,
              error: rejectResult.payload?.error ?? null,
              payload_keys: Object.keys(rejectResult.payload ?? {}),
            }
          )
    );

    // 9. Guard accepts WhatsApp with {ref}
    const acceptResult = await callTrackingLinksApi(bearer, {
      name: "Smoke Guard With Ref",
      destination_type: "whatsapp",
      phone_number: "5511999990000",
      prefill_message: "Olá! Vim pelo anúncio e quero saber sobre {ref}.",
      utm_source: "meta",
      utm_medium: "paid-social",
    });
    const acceptedItem =
      acceptResult.payload &&
      typeof acceptResult.payload.item === "object" &&
      acceptResult.payload.item !== null
        ? (acceptResult.payload.item as Record<string, unknown>)
        : null;
    const itemPrefill =
      typeof acceptedItem?.prefill_message === "string"
        ? acceptedItem.prefill_message
        : null;
    const acceptOk =
      acceptResult.status === 200 &&
      acceptedItem !== null &&
      typeof itemPrefill === "string" &&
      itemPrefill.includes("{ref}");
    checks.push(
      acceptOk
        ? makeCheck(
            "whatsapp_prefill_ref_required_accepts_with_ref",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "POST com {ref} aceito; item.prefill_message contém {ref}",
            {
              status: acceptResult.status,
              item_prefill_message: itemPrefill,
            }
          )
        : makeCheck(
            "whatsapp_prefill_ref_required_accepts_with_ref",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "POST com {ref} não foi aceito ou item não contém {ref}",
            {
              status: acceptResult.status,
              item_prefill_message: itemPrefill,
              payload_keys: Object.keys(acceptResult.payload ?? {}),
            }
          )
    );

    // 10. Guard does not block URL destination
    const urlResult = await callTrackingLinksApi(bearer, {
      name: "Smoke Guard URL Dest",
      destination_type: "url",
      destination_url: "https://example.com/smoke-guard",
      utm_source: "meta",
      utm_medium: "paid-social",
    });
    const urlItem =
      urlResult.payload &&
      typeof urlResult.payload.item === "object" &&
      urlResult.payload.item !== null
        ? (urlResult.payload.item as Record<string, unknown>)
        : null;
    const urlOk =
      urlResult.status === 200 &&
      urlItem !== null &&
      urlItem.destination_type === "url";
    checks.push(
      urlOk
        ? makeCheck(
            "whatsapp_prefill_ref_required_does_not_block_url",
            "PASS",
            "BLOQUEADOR_CRITICO",
            "POST URL sem {ref} aceito; destination_type = url",
            {
              status: urlResult.status,
              destination_type: urlItem?.destination_type ?? null,
            }
          )
        : makeCheck(
            "whatsapp_prefill_ref_required_does_not_block_url",
            "FAIL",
            "BLOQUEADOR_CRITICO",
            "POST URL foi bloqueado indevidamente ou item ausente",
            {
              status: urlResult.status,
              payload_keys: Object.keys(urlResult.payload ?? {}),
              destination_type: urlItem?.destination_type ?? null,
            }
          )
    );
  }

  printReport(checks, {
    app_origin: APP_ORIGIN,
    actor_email: email,
    tenant_id: tenantId,
    tracking_link_id: link.id,
    slug: link.slug,
    ref1,
    ref2,
    anon_key_present: Boolean(ANON_KEY),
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
    `WHATSAPP_REF_PER_CLICK_SMOKE_SUMMARY PASS=${totals.PASS} FAIL=${totals.FAIL} SKIPPED_ENV=${totals.SKIPPED_ENV} NOT_EXECUTED=${totals.NOT_EXECUTED} BLOCKERS=${blockers.length} WARNINGS=${warnings.length}`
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
      "whatsapp_ref_template_preserved_in_seed",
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
