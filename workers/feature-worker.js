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

  const pollMs = Number(env("FEATURE_WORKER_POLL_MS", "30000"));
  const queueBatch = Number(env("FEATURE_WORKER_QUEUE_BATCH", "1000"));
  const conversationBatch = Number(env("FEATURE_WORKER_CONVERSATION_BATCH", "500"));
  const decisionWindow = env("FEATURE_WORKER_DECISION_WINDOW", "24h");
  const once = env("FEATURE_WORKER_ONCE", "0") === "1";

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  do {
    const conversationResult = await supabase.rpc("process_conversation_batch_v1", {
      p_limit: conversationBatch,
    });
    if (conversationResult.error) {
      console.error("[feature-worker] process_conversation_batch_v1 failed:", conversationResult.error.message);
    } else {
      console.log("[feature-worker] conversation batch:", conversationResult.data);
    }

    const refreshResult = await supabase.rpc("refresh_analytics_views");
    if (refreshResult.error) {
      console.error("[feature-worker] refresh_analytics_views failed:", refreshResult.error.message);
    } else {
      console.log("[feature-worker] refresh_analytics_views ok");
    }

    const enqueueResult = await supabase.rpc("enqueue_decisions_v1", {
      p_tenant_id: null,
      p_window: decisionWindow,
      p_limit: queueBatch,
    });
    if (enqueueResult.error) {
      console.error("[feature-worker] enqueue_decisions_v1 failed:", enqueueResult.error.message);
    } else {
      console.log("[feature-worker] enqueued decisions:", enqueueResult.data);
    }

    if (!once) {
      await sleep(Math.max(1000, pollMs));
    }
  } while (!once);
}

run().catch((error) => {
  console.error("[feature-worker] fatal:", error);
  process.exitCode = 1;
});


