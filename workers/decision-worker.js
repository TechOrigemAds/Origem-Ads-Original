/* eslint-disable @typescript-eslint/no-require-imports */
const { createClient } = require("@supabase/supabase-js");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getEnv(name, fallback = "") {
  const value = process.env[name];
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  return fallback;
}

async function run() {
  const supabaseUrl = getEnv("NEXT_PUBLIC_SUPABASE_URL", getEnv("SUPABASE_URL"));
  const serviceRoleKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const workerId = getEnv("DECISION_WORKER_ID", `decision-worker-${process.pid}`);
  const workerType = getEnv("DECISION_WORKER_TYPE", "decision-worker");
  const workerVersion = getEnv("DECISION_WORKER_VERSION", "v1");
  const windowName = getEnv("DECISION_WINDOW", "24h");
  const queueBatch = Number(getEnv("DECISION_QUEUE_BATCH", "500"));
  const topN = Number(getEnv("DECISION_TOP_N", "3"));
  const maxAttempts = Number(getEnv("DECISION_MAX_ATTEMPTS", "5"));
  const pollMs = Number(getEnv("DECISION_POLL_MS", "1000"));
  const once = getEnv("DECISION_WORKER_ONCE", "0") === "1";
  const autoEnqueue = getEnv("DECISION_AUTO_ENQUEUE", "1") === "1";

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  do {
    if (autoEnqueue) {
      const { error: enqueueError } = await supabase.rpc("enqueue_decisions_v1", {
        p_tenant_id: null,
        p_window: windowName,
        p_limit: queueBatch,
      });
      if (enqueueError) {
        console.error("[decision-worker] enqueue failed:", enqueueError.message);
      }
    }

    const { data, error } = await supabase.rpc("run_decision_worker_tick_v1", {
      p_worker_id: workerId,
      p_worker_type: workerType,
      p_worker_version: workerVersion,
      p_top_n: topN,
      p_max_attempts: maxAttempts,
    });

    if (error) {
      console.error("[decision-worker] tick failed:", error.message);
    } else {
      console.log("[decision-worker] tick:", data);
    }

    if (!once) {
      await sleep(Math.max(250, pollMs));
    }
  } while (!once);
}

run().catch((error) => {
  console.error("[decision-worker] fatal:", error);
  process.exitCode = 1;
});


