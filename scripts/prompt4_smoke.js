const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env.vercel.production.local') });

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRole) {
    throw new Error('Missing Supabase URL or service role key');
  }

  const supabase = createClient(supabaseUrl, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const runId = `prompt4_${Date.now()}`;
  const { data, error } = await supabase.rpc('run_prompt4_smoke_v1', { p_run_id: runId });
  if (error) throw error;

  const output = {
    executed_at: new Date().toISOString(),
    run_id: runId,
    result: data,
  };

  const outputPath = path.resolve(__dirname, '..', 'docs', 'data_moat_v6_prompt4_smoke_result.json');
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output, null, 2));
}

main().catch((error) => {
  console.error('[prompt4-smoke] failed:', error.message);
  process.exitCode = 1;
});
