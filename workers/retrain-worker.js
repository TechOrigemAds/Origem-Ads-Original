/* eslint-disable @typescript-eslint/no-require-imports */
const { createClient } = require("@supabase/supabase-js");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function env(name, fallback = "") {
  const value = process.env[name];
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  return fallback;
}

async function run() {
  const supabaseUrl = env("NEXT_PUBLIC_SUPABASE_URL", env("SUPABASE_URL"));
  const serviceRoleKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const pollMs = Number(env("RETRAIN_WORKER_POLL_MS", "900000"));
  const once = env("RETRAIN_WORKER_ONCE", "0") === "1";

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  do {
    const outcomes = await supabase
      .from("decision_outcomes")
      .select("id", { count: "exact", head: true });

    const counterfactuals = await supabase
      .from("counterfactual_dataset")
      .select("counterfactual_id", { count: "exact", head: true });

    if (outcomes.error || counterfactuals.error) {
      console.error("[retrain-worker] dataset probe failed", {
        outcomesError: outcomes.error?.message,
        counterfactualsError: counterfactuals.error?.message,
      });
    } else {
      console.log("[retrain-worker] dataset sizes", {
        outcomes: outcomes.count ?? 0,
        counterfactuals: counterfactuals.count ?? 0,
      });
    }

    if (!once) {
      await sleep(Math.max(10000, pollMs));
    }
  } while (!once);
}

run().catch((error) => {
  console.error("[retrain-worker] fatal:", error);
  process.exitCode = 1;
});


