import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export async function processPendingDecisions() {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    console.warn("Supabase admin client não configurado. Abortando decision worker.");
    return;
  }

  const { data: jobs, error } = await supabase
    .from("decision_jobs")
    .select("id, tenant_id, status")
    .eq("status", "pending");

  if (error || !jobs || jobs.length === 0) {
    return;
  }

  for (const job of jobs) {
    // Hoje o pipeline de decisão é global, mas mantemos a fila por tenant para evoluções futuras.
    const { error: pipelineError } = await supabase.rpc("run_decision_pipeline");

    if (!pipelineError) {
      await supabase
        .from("decision_jobs")
        .update({ status: "done" })
        .eq("id", job.id);
    }
  }
}

