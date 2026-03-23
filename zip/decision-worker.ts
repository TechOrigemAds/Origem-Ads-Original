import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export async function processPendingDecisions() {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    console.warn("Supabase admin client não configurado. Abortando decision worker.");
    return;
  }

  const { data: jobs, error } = await supabase.rpc("get_pending_decision_jobs");

  if (error || !jobs || jobs.length === 0) {
    return;
  }

  for (const job of jobs) {
    // Hoje o pipeline de decisão é global, mas mantemos a fila por tenant para evoluções futuras.
    const { error: pipelineError } = await supabase.rpc("run_decision_pipeline");

    if (!pipelineError) {
      await supabase.rpc("mark_decision_job_done", { p_job_id: job.id });
    }
  }
}

