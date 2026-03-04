import { createClient } from "@supabase/supabase-js";

async function run() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { error: pipelineError } = await supabase.rpc("run_decision_pipeline");

  if (pipelineError) {
    throw new Error(`Failed to run SQL decision pipeline: ${pipelineError.message}`);
  }

  console.log("[decision-engine] SQL decision pipeline executed successfully.");
}

run().catch((error) => {
  console.error("[decision-engine]", error);
  process.exitCode = 1;
});
