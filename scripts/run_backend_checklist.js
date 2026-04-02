const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");

const envCandidates = [
  path.join(process.cwd(), ".env.local"),
  path.join(process.cwd(), "..", "supabase", ".env.local"),
  path.join(__dirname, "..", ".env.local"),
  path.join(__dirname, "..", "..", "supabase", ".env.local"),
];

function loadEnvFromCandidates() {
  const loadedEnvPath = envCandidates.find((candidate) => fs.existsSync(candidate));

  if (loadedEnvPath) {
    dotenv.config({ path: loadedEnvPath });
  }

  return loadedEnvPath ?? null;
}

function isValidHttpUrl(value) {
  if (!value || !String(value).trim()) {
    return false;
  }

  try {
    const parsed = new URL(String(value));
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function assertOk(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
  console.log(`PASS ${message}`);
}

function toNumber(value) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function approxEqual(actual, expected, epsilon = 0.0001) {
  return Math.abs(actual - expected) <= epsilon;
}

(async () => {
  const loadedEnvPath = loadEnvFromCandidates();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!isValidHttpUrl(supabaseUrl)) {
    throw new Error(
      `Missing or invalid Supabase URL env (NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL). loaded_env_path=${loadedEnvPath ?? "none"}`
    );
  }

  if (!serviceRoleKey || !String(serviceRoleKey).trim()) {
    throw new Error(
      `Missing SUPABASE_SERVICE_ROLE_KEY env. loaded_env_path=${loadedEnvPath ?? "none"}`
    );
  }

  const supabase = createClient(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  const tenantId = "11111111-1111-1111-1111-111111111111";
  const adId = "22222222-2222-2222-2222-222222222222";
  const canonicalDailySpend = 10;
  const legacyDailySpend = 100;
  const spendWindow7dDays = 7;
  const spendWindow30dDays = 30;

  await supabase.from("tenants").upsert({ id: tenantId, name: "tenant_test" });

  await supabase.from("ads").upsert({
    id: adId,
    tenant_id: tenantId,
    name: "ad_test",
    platform: "meta",
    destination_url: "https://example.com/ad-test",
    ad_spend: 100,
  });

  await supabase.from("sales").delete().eq("tenant_id", tenantId).eq("ad_id", adId);
  await supabase.from("clicks").delete().eq("tenant_id", tenantId).eq("ad_id", adId);
  await supabase
    .from("ad_spend_daily")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId);
  await supabase
    .from("ad_metrics_daily")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId);

  const now = Date.now();
  const clicks = [];

  for (let index = 0; index < 60; index += 1) {
    const createdAt = new Date(now - (index % 29) * 24 * 60 * 60 * 1000);

    clicks.push({
      ad_id: adId,
      tenant_id: tenantId,
      tracking_id: `t-${index}-${Date.now()}`,
      channel: "meta",
      created_at: createdAt.toISOString(),
    });
  }

  const insertedClicks = await supabase
    .from("clicks")
    .insert(clicks)
    .select("id, tracking_id, created_at");

  assertOk(!insertedClicks.error, `insert clicks (${insertedClicks.error?.message ?? "ok"})`);

  const spendRows = [];

  for (let index = 0; index < 30; index += 1) {
    const dateObj = new Date(now - index * 24 * 60 * 60 * 1000);
    const dateIso = dateObj.toISOString().slice(0, 10);

    spendRows.push({
      tenant_id: tenantId,
      ad_id: adId,
      platform: "meta",
      spend: canonicalDailySpend,
      revenue: 0,
      sales_count: 0,
      campaign_id: "campaign_test",
      external_ad_id: adId,
      impressions: 2000,
      clicks: 80,
      date: dateIso,
    });
  }

  const insertedSpend = await supabase.from("ad_metrics_daily").insert(spendRows);
  assertOk(
    !insertedSpend.error,
    `insert ad_metrics_daily (${insertedSpend.error?.message ?? "ok"})`
  );

  // Legacy compatibility seed for older SQL paths still reading ad_spend_daily.
  const legacySpendRows = spendRows.map((row) => ({
    tenant_id: row.tenant_id,
    ad_id: row.ad_id,
    platform: row.platform,
    spend: legacyDailySpend,
    impressions: row.impressions,
    clicks: row.clicks,
    ctr: 0.03,
    cpm: 12,
    frequency: 1.6,
    date: row.date,
    recorded_at: row.date,
  }));

  const insertedLegacySpend = await supabase.from("ad_spend_daily").insert(legacySpendRows);
  assertOk(
    !insertedLegacySpend.error,
    `insert legacy ad_spend_daily (${insertedLegacySpend.error?.message ?? "ok"})`
  );

  const salesPayload = (insertedClicks.data ?? []).slice(0, 6).map((row) => ({
    tenant_id: tenantId,
    ad_id: adId,
    tracking_id: row.tracking_id,
    value: 100,
    status: "confirmed",
    created_at: row.created_at,
  }));

  const insertedSales = await supabase
    .from("sales")
    .insert(salesPayload)
    .select("id, status, confirmed_at")
    .limit(1);

  assertOk(!insertedSales.error, `insert confirmed sales (${insertedSales.error?.message ?? "ok"})`);
  assertOk(Boolean(insertedSales.data?.[0]?.confirmed_at), "TEST1 confirmed_at auto-filled");

  const refreshResult = await supabase.rpc("refresh_analytics_views");
  assertOk(!refreshResult.error, `TEST2 refresh_analytics_views (${refreshResult.error?.message ?? "ok"})`);

  const roas7d = await supabase
    .from("roas_7d")
    .select("tenant_id, ad_id, sales_7d, revenue_7d, spend_7d, roas_7d")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .maybeSingle();

  assertOk(!roas7d.error, `TEST2 roas_7d query (${roas7d.error?.message ?? "ok"})`);
  assertOk(Boolean(roas7d.data), "TEST2 roas_7d row exists");
  const roas7dSpend = toNumber(roas7d.data?.spend_7d);
  const expectedRoas7dSpend = canonicalDailySpend * spendWindow7dDays;
  assertOk(
    approxEqual(roas7dSpend, expectedRoas7dSpend),
    `GUARD roas_7d canonical spend precedence (expected=${expectedRoas7dSpend}, actual=${roas7dSpend})`
  );

  const roas30d = await supabase
    .from("roas_30d")
    .select("tenant_id, ad_id, sales_30d, revenue_30d, spend_30d, roas_30d")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .maybeSingle();

  assertOk(!roas30d.error, `TEST2 roas_30d query (${roas30d.error?.message ?? "ok"})`);
  assertOk(Boolean(roas30d.data), "TEST2 roas_30d row exists");
  const roas30dSpend = toNumber(roas30d.data?.spend_30d);
  const expectedRoas30dSpend = canonicalDailySpend * spendWindow30dDays;
  assertOk(
    approxEqual(roas30dSpend, expectedRoas30dSpend),
    `GUARD roas_30d canonical spend precedence (expected=${expectedRoas30dSpend}, actual=${roas30dSpend})`
  );

  const radarMv = await supabase
    .from("ad_profit_radar_mv")
    .select("tenant_id, external_ad_id, spend_7d")
    .eq("tenant_id", tenantId)
    .eq("external_ad_id", adId)
    .maybeSingle();

  assertOk(!radarMv.error, `TEST2 ad_profit_radar_mv query (${radarMv.error?.message ?? "ok"})`);
  assertOk(Boolean(radarMv.data), "TEST2 ad_profit_radar_mv row exists");
  const radarSpendWithLegacyPresent = toNumber(radarMv.data?.spend_7d);

  const removeLegacySpend = await supabase
    .from("ad_spend_daily")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId);

  assertOk(
    !removeLegacySpend.error,
    `TEST2 remove legacy ad_spend_daily for guard (${removeLegacySpend.error?.message ?? "ok"})`
  );

  const refreshAfterLegacyDelete = await supabase.rpc("refresh_analytics_views");
  assertOk(
    !refreshAfterLegacyDelete.error,
    `TEST2 refresh_analytics_views after legacy delete (${refreshAfterLegacyDelete.error?.message ?? "ok"})`
  );

  const radarMvWithoutLegacy = await supabase
    .from("ad_profit_radar_mv")
    .select("tenant_id, external_ad_id, spend_7d")
    .eq("tenant_id", tenantId)
    .eq("external_ad_id", adId)
    .maybeSingle();

  assertOk(
    !radarMvWithoutLegacy.error,
    `TEST2 ad_profit_radar_mv query after legacy delete (${radarMvWithoutLegacy.error?.message ?? "ok"})`
  );
  assertOk(Boolean(radarMvWithoutLegacy.data), "TEST2 ad_profit_radar_mv row exists after legacy delete");

  const radarSpendWithoutLegacy = toNumber(radarMvWithoutLegacy.data?.spend_7d);
  assertOk(
    approxEqual(radarSpendWithLegacyPresent, radarSpendWithoutLegacy),
    `GUARD ad_profit_radar_mv fallback isolation (with_legacy=${radarSpendWithLegacyPresent}, without_legacy=${radarSpendWithoutLegacy})`
  );

  const processResult = await supabase.rpc("process_ad_decisions");
  assertOk(
    !processResult.error,
    `TEST3 process_ad_decisions (${processResult.error?.message ?? "ok"})`
  );

  const decisions = await supabase
    .from("ad_decisions")
    .select("decision, confidence, roas, sales, total_sales, marginal_profit")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .maybeSingle();

  assertOk(!decisions.error, `TEST3 ad_decisions query (${decisions.error?.message ?? "ok"})`);
  assertOk(Boolean(decisions.data), "TEST3 ad_decisions row exists");
  const expectedMarginalProfit = 600 - expectedRoas30dSpend;
  const actualMarginalProfit = toNumber(decisions.data?.marginal_profit);
  assertOk(
    approxEqual(actualMarginalProfit, expectedMarginalProfit),
    `GUARD process_ad_decisions canonical spend precedence (expected_marginal_profit=${expectedMarginalProfit}, actual=${actualMarginalProfit})`
  );

  const refreshFeaturesResult = await supabase.rpc("refresh_ad_features_daily", {
    p_from: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    p_to: new Date().toISOString().slice(0, 10),
  });

  assertOk(
    !refreshFeaturesResult.error,
    `TEST3 refresh_ad_features_daily (${refreshFeaturesResult.error?.message ?? "ok"})`
  );

  const adFeaturesLatest = await supabase
    .from("ad_features_daily")
    .select("tenant_id, ad_id, date, spend")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();

  assertOk(
    !adFeaturesLatest.error,
    `TEST3 ad_features_daily query (${adFeaturesLatest.error?.message ?? "ok"})`
  );
  assertOk(Boolean(adFeaturesLatest.data), "TEST3 ad_features_daily row exists");

  const latestFeatureSpend = toNumber(adFeaturesLatest.data?.spend);
  assertOk(
    approxEqual(latestFeatureSpend, canonicalDailySpend),
    `GUARD refresh_ad_features_daily canonical spend precedence (expected=${canonicalDailySpend}, actual=${latestFeatureSpend})`
  );

  const cache = await supabase
    .from("dashboard_cache")
    .select("ad_id, ad_name, roas_7d, total_sales, decision, confidence, updated_at")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .maybeSingle();

  assertOk(!cache.error, `TEST4 dashboard_cache query (${cache.error?.message ?? "ok"})`);
  assertOk(Boolean(cache.data), "TEST4 dashboard_cache row exists");

  const cronJobs = await supabase.rpc("get_backend_cron_jobs");
  assertOk(!cronJobs.error, `Cron jobs rpc (${cronJobs.error?.message ?? "ok"})`);
  assertOk(Array.isArray(cronJobs.data) && cronJobs.data.length >= 2, "Cron jobs configured");

  const perfProbe = await supabase.rpc("dashboard_cache_perf_probe", {
    p_tenant_id: tenantId,
  });

  assertOk(!perfProbe.error, `TEST5 performance probe (${perfProbe.error?.message ?? "ok"})`);

  const perfData = perfProbe.data;
  let executionTimeMs = null;

  if (Array.isArray(perfData) && perfData[0] && perfData[0]["Execution Time"] != null) {
    executionTimeMs = Number(perfData[0]["Execution Time"]);
  } else if (perfData && perfData["Execution Time"] != null) {
    executionTimeMs = Number(perfData["Execution Time"]);
  }

  console.log("EXECUTION_TIME_MS", executionTimeMs);
  if (executionTimeMs != null) {
    console.log("PERF_OK_UNDER_20MS", executionTimeMs < 20);
  }

  console.log(
    JSON.stringify(
      {
        roas_7d: roas7d.data,
        decision: decisions.data,
        cache: cache.data,
        cron_jobs: cronJobs.data,
        execution_time_ms: executionTimeMs,
      },
      null,
      2
    )
  );
})().catch((error) => {
  console.error("CHECKLIST_ERROR", error.message);
  process.exit(1);
});
