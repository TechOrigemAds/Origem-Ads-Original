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

  const target = [
    "handle_new_user",
    "get_current_tenant_id",
    "set_tenant_id",
    "update_ad_metrics_daily",
    "refresh_ad_performance_cache",
    "process_ad_decisions_v3",
    "create_tenant_for_user",
    "bootstrap_dashboard",
    "mark_sale_status",
    "sync_ad_spend_date_columns",
    "sync_sales_amounts",
    "sync_ad_decisions_sales_alias",
    "refresh_ad_roas_mat",
    "get_user_tenant",
  ];

  const audit = await supabase.rpc("audit_public_functions_search_path");

  if (audit.error) {
    console.error("AUDIT_ERROR", audit.error.message);
    process.exit(1);
  }

  const rows = audit.data || [];
  const existing = rows.filter((row) => target.includes(row.function_name));

  const existingNames = new Set(existing.map((row) => row.function_name));
  const missing = target.filter((name) => !existingNames.has(name));

  const riskyAfterFix = existing.filter(
    (row) => row.security_definer && !row.has_fixed_search_path
  );

  console.log("EXISTING_TARGET_FUNCTIONS", existing.length);
  console.log(
    JSON.stringify(
      existing.map((row) => ({
        fn: `${row.function_name}(${row.identity_arguments})`,
        security_definer: row.security_definer,
        has_fixed_search_path: row.has_fixed_search_path,
        proconfig: row.proconfig,
      })),
      null,
      2
    )
  );

  console.log("MISSING_FROM_DB", missing.length);
  console.log(JSON.stringify(missing, null, 2));

  console.log("RISKY_AFTER_FIX", riskyAfterFix.length);
  if (riskyAfterFix.length > 0) {
    console.log(JSON.stringify(riskyAfterFix, null, 2));
    process.exit(2);
  }
})();
