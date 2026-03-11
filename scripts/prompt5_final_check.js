const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env.vercel.production.local') });

function assertCondition(condition, message, details) {
  if (!condition) {
    const suffix = details ? ` | ${JSON.stringify(details)}` : '';
    throw new Error(`${message}${suffix}`);
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRole) {
    throw new Error('Missing Supabase URL or service role key');
  }

  const supabase = createClient(supabaseUrl, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const runId = `prompt5_${Date.now()}`;

  const sampleText = '  Quero   comprar\nAGORA  '; 
  const { data: normalizedA, error: normErrA } = await supabase.rpc('normalize_message_text_v1', { p_text: sampleText });
  if (normErrA) throw normErrA;
  const { data: normalizedB, error: normErrB } = await supabase.rpc('normalize_message_text_v1', { p_text: sampleText });
  if (normErrB) throw normErrB;

  const { data: hashA, error: hashErrA } = await supabase.rpc('message_hash_v1', { p_text: sampleText });
  if (hashErrA) throw hashErrA;
  const { data: hashB, error: hashErrB } = await supabase.rpc('message_hash_v1', { p_text: sampleText });
  if (hashErrB) throw hashErrB;

  assertCondition(normalizedA === normalizedB, 'Normalization must be deterministic', { normalizedA, normalizedB });
  assertCondition(hashA === hashB, 'Hash must be deterministic', { hashA, hashB });

  const { data: batchData, error: batchError } = await supabase.rpc('process_conversation_batch_v1', { p_limit: 50 });
  if (batchError) throw batchError;

  const { data: p2Data, error: p2Error } = await supabase.rpc('run_prompt2_smoke_v1', { p_run_id: `${runId}_p2` });
  if (p2Error) throw p2Error;
  assertCondition(p2Data?.ok === true, 'Prompt2 smoke failed', p2Data);

  const { data: p3Data, error: p3Error } = await supabase.rpc('run_prompt3_smoke_v1', { p_run_id: `${runId}_p3` });
  if (p3Error) throw p3Error;
  assertCondition(p3Data?.ok === true, 'Prompt3 smoke failed', p3Data);

  const { data: tenantRow, error: tenantError } = await supabase
    .from('tenants')
    .select('id')
    .limit(1)
    .single();
  if (tenantError) throw tenantError;

  const { data: reviewItem, error: enqueueError } = await supabase.rpc('enqueue_review_item_v1', {
    p_tenant_id: tenantRow.id,
    p_conversation_id: `prompt5_conv_${runId}`,
    p_source_type: 'prompt5_final_check',
    p_source_id: runId,
    p_reason_code: 'fallback_not_configured',
    p_priority: 30,
    p_payload: { source: 'prompt5_final_check', run_id: runId },
  });
  if (enqueueError) throw enqueueError;
  assertCondition(!!reviewItem?.id, 'Review queue enqueue failed', reviewItem);

  const { data: resolveData, error: resolveError } = await supabase.rpc('resolve_review_item_v1', {
    p_review_id: reviewItem.id,
    p_actor: 'prompt5-final',
    p_note: 'final hardening validation',
  });
  if (resolveError) throw resolveError;
  assertCondition(resolveData?.status === 'resolved', 'Review queue resolve failed', resolveData);

  const output = {
    executed_at: new Date().toISOString(),
    run_id: runId,
    checks: {
      normalization_deterministic: normalizedA === normalizedB,
      hash_deterministic: hashA === hashB,
      batch_probe_executed: true,
      prompt2_smoke_ok: p2Data?.ok === true,
      prompt3_smoke_ok: p3Data?.ok === true,
      review_queue_enqueue_ok: !!reviewItem?.id,
      review_queue_resolve_ok: resolveData?.status === 'resolved',
    },
    normalized: normalizedA,
    hash: hashA,
    batch_probe: batchData,
    prompt2: p2Data,
    prompt3: p3Data,
    review_queue: {
      enqueued: reviewItem,
      resolved: resolveData,
    },
  };

  const outputPath = path.resolve(__dirname, '..', 'docs', 'data_moat_v6_prompt5_final_result.json');
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output, null, 2));
}

main().catch((error) => {
  console.error('[prompt5-final] failed:', error.message);
  process.exitCode = 1;
});
