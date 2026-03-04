const fs = require("fs");
const { createClient } = require("@supabase/supabase-js");

function loadEnv(filePath) {
  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .reduce((acc, line) => {
      const idx = line.indexOf("=");
      if (idx > 0) {
        acc[line.slice(0, idx)] = line.slice(idx + 1);
      }
      return acc;
    }, {});
}

function assertOk(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
  console.log(`PASS ${message}`);
}

(async () => {
  const env = loadEnv(".env.local");
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  const tenantId = "11111111-1111-1111-1111-111111111111";
  const adId = "22222222-2222-2222-2222-222222222222";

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
      spend: 10,
      impressions: 2000,
      clicks: 80,
      ctr: 0.03,
      cpm: 12,
      frequency: 1.6,
      date: dateIso,
      recorded_at: dateIso,
    });
  }

  const insertedSpend = await supabase.from("ad_spend_daily").insert(spendRows);
  assertOk(
    !insertedSpend.error,
    `insert ad_spend_daily (${insertedSpend.error?.message ?? "ok"})`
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

  const processResult = await supabase.rpc("process_ad_decisions");
  assertOk(
    !processResult.error,
    `TEST3 process_ad_decisions (${processResult.error?.message ?? "ok"})`
  );

  const decisions = await supabase
    .from("ad_decisions")
    .select("decision, confidence, roas, sales, total_sales")
    .eq("tenant_id", tenantId)
    .eq("ad_id", adId)
    .maybeSingle();

  assertOk(!decisions.error, `TEST3 ad_decisions query (${decisions.error?.message ?? "ok"})`);
  assertOk(Boolean(decisions.data), "TEST3 ad_decisions row exists");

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
