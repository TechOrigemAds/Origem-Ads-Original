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
      auth: { autoRefreshToken: false, persistSession: false },
    }
  );

  const runId = `journey_${Date.now()}`;
  let data = null;
  let error = null;

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const withArg = await supabase.rpc("run_journey_stitching_smoke_v1", {
      p_run_id: runId,
    });

    if (!withArg.error) {
      data = withArg.data;
      error = null;
      break;
    }

    const withoutArg = await supabase.rpc("run_journey_stitching_smoke_v1");
    if (!withoutArg.error) {
      data = withoutArg.data;
      error = null;
      break;
    }

    error = withArg.error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  if (error) {
    console.error("JOURNEY_SMOKE_ERROR", error.message);
    process.exit(1);
  }

  console.log(JSON.stringify(data, null, 2));

  const ok = !!data?.ok;
  if (!ok) {
    console.error("JOURNEY_SMOKE_FAILED", JSON.stringify(data?.checks || {}, null, 2));
    process.exit(1);
  }

  console.log("JOURNEY_SMOKE_PASS", runId);
})();
