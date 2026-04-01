#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
const path = require("node:path");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const APP_URL = (process.env.SMOKE_APP_URL || "http://localhost:3000").trim();
const TENANT_ID = (process.env.CANONICAL_GATE_TENANT_ID || "").trim();
const BROKEN_BASELINE = Number(process.env.CANONICAL_GATE_BROKEN_BASELINE || "0");
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function fail(message, extra = {}) {
  const payload = {
    status: "ERROR",
    message,
    ...extra,
  };
  console.error(JSON.stringify(payload, null, 2));
  process.exit(1);
}

function parseServingMetrics(warning) {
  if (typeof warning !== "string" || warning.length === 0) {
    return { canonical: null, fallback: null, missing: null };
  }

  const match = warning.match(/canonical=(\d+),\s*fallback=(\d+),\s*missing=(\d+)/i);
  if (!match) {
    return { canonical: null, fallback: null, missing: null };
  }

  return {
    canonical: Number(match[1]),
    fallback: Number(match[2]),
    missing: Number(match[3]),
  };
}

function classify(params) {
  const { brokenCount, missing, fallback, baseline } = params;

  if (typeof missing === "number" && missing > 0) {
    return "CRITICAL";
  }

  if (Number.isFinite(brokenCount) && Number.isFinite(baseline) && brokenCount > baseline) {
    return "CRITICAL";
  }

  if (typeof fallback === "number" && fallback > 0 && (missing === 0 || missing === null)) {
    return "WARNING";
  }

  if ((missing === 0 || missing === null) && brokenCount === 0) {
    return "PASS";
  }

  return "WARNING";
}

async function ensureActorForTenant(admin, anon, tenantId) {
  const suffix = Date.now();
  const email = `gate.canonical.${suffix}@origemads.local`;
  const password = `Gate!${suffix}Aa`;

  const createdUser = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createdUser.error || !createdUser.data.user?.id) {
    throw new Error(`create user failed: ${createdUser.error?.message || "missing user id"}`);
  }

  const userId = createdUser.data.user.id;

  const existingMember = await admin
    .from("tenant_members")
    .select("id,tenant_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (existingMember.error) {
    throw new Error(`tenant member lookup failed: ${existingMember.error.message}`);
  }

  if (existingMember.data?.id) {
    const memberUpdate = await admin
      .from("tenant_members")
      .update({
        tenant_id: tenantId,
        role: "owner",
        is_default: true,
      })
      .eq("id", existingMember.data.id);

    if (memberUpdate.error) {
      throw new Error(`tenant member update failed: ${memberUpdate.error.message}`);
    }
  } else {
    const memberInsert = await admin.from("tenant_members").insert({
      tenant_id: tenantId,
      user_id: userId,
      role: "owner",
      is_default: true,
    });

    if (memberInsert.error) {
      throw new Error(`tenant member insert failed: ${memberInsert.error.message}`);
    }
  }

  const profileUpsert = await admin.from("users_profile").upsert({
    user_id: userId,
    email,
    tenant_id: tenantId,
  });

  if (profileUpsert.error) {
    throw new Error(`users_profile upsert failed: ${profileUpsert.error.message}`);
  }

  const signIn = await anon.auth.signInWithPassword({ email, password });
  if (signIn.error || !signIn.data.session?.access_token) {
    throw new Error(`sign in failed: ${signIn.error?.message || "missing token"}`);
  }

  return signIn.data.session.access_token;
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    fail("Missing Supabase env vars.", {
      required: [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
      ],
    });
  }

  if (!TENANT_ID) {
    fail("CANONICAL_GATE_TENANT_ID is required.");
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });

  const tenantCheck = await admin.from("tenants").select("id").eq("id", TENANT_ID).maybeSingle();
  if (tenantCheck.error || !tenantCheck.data) {
    fail("Tenant not found for canonical gate.", {
      tenant_id: TENANT_ID,
      db_error: tenantCheck.error?.message || null,
    });
  }

  const health = await admin
    .from("attribution_tracking_health_v")
    .select(
      "tenant_id,attribution_total,attribution_with_tracking_id,attribution_without_tracking_id,broken_attribution_count"
    )
    .eq("tenant_id", TENANT_ID)
    .maybeSingle();

  if (health.error) {
    fail("Failed to read attribution_tracking_health_v.", {
      tenant_id: TENANT_ID,
      db_error: health.error.message,
    });
  }

  const accessToken = await ensureActorForTenant(admin, anon, TENANT_ID);

  const radarResponse = await fetch(`${APP_URL}/api/radar`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "x-tenant-id": TENANT_ID,
    },
  });

  let radarPayload = null;
  try {
    radarPayload = await radarResponse.json();
  } catch {
    radarPayload = null;
  }

  if (!radarResponse.ok) {
    fail("Radar request failed.", {
      tenant_id: TENANT_ID,
      app_url: APP_URL,
      radar_status: radarResponse.status,
      radar_payload: radarPayload,
    });
  }

  const radarWarning =
    typeof radarPayload?.radar_warning === "string" ? radarPayload.radar_warning : null;
  let effectiveWarning = radarWarning;

  if (!effectiveWarning) {
    const overviewResponse = await fetch(`${APP_URL}/api/dashboard/overview`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "x-tenant-id": TENANT_ID,
      },
    });

    if (overviewResponse.ok) {
      let overviewPayload = null;
      try {
        overviewPayload = await overviewResponse.json();
      } catch {
        overviewPayload = null;
      }

      const overviewWarning =
        typeof overviewPayload?.serving?.warning === "string"
          ? overviewPayload.serving.warning
          : null;

      if (overviewWarning) {
        effectiveWarning = overviewWarning;
      }
    }
  }

  const servingMetrics = parseServingMetrics(effectiveWarning);
  const healthRow = health.data || {
    attribution_total: 0,
    attribution_with_tracking_id: 0,
    attribution_without_tracking_id: 0,
    broken_attribution_count: 0,
  };

  const classification = classify({
    brokenCount: Number(healthRow.broken_attribution_count || 0),
    missing: servingMetrics.missing,
    fallback: servingMetrics.fallback,
    baseline: Number.isFinite(BROKEN_BASELINE) ? BROKEN_BASELINE : 0,
  });

  const output = {
    status: classification,
    tenant_id: TENANT_ID,
    thresholds: {
      broken_baseline: Number.isFinite(BROKEN_BASELINE) ? BROKEN_BASELINE : 0,
      critical_if_missing_gt: 0,
      critical_if_broken_gt_baseline: true,
      warning_if_fallback_gt: 0,
    },
    health: {
      attribution_total: Number(healthRow.attribution_total || 0),
      attribution_with_tracking_id: Number(healthRow.attribution_with_tracking_id || 0),
      attribution_without_tracking_id: Number(healthRow.attribution_without_tracking_id || 0),
      broken_attribution_count: Number(healthRow.broken_attribution_count || 0),
    },
    serving: {
      radar_source: radarPayload?.radar_source ?? null,
      radar_warning: effectiveWarning,
      canonical: servingMetrics.canonical,
      fallback: servingMetrics.fallback,
      missing: servingMetrics.missing,
    },
  };

  console.log(JSON.stringify(output, null, 2));

  if (classification === "CRITICAL") {
    process.exit(2);
  }
}

main().catch((error) => {
  fail("Unhandled canonical gate error.", { details: error?.message || String(error) });
});
