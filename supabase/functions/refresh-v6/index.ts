import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  // Daily sync
  await supabase.rpc('sync_growth_metrics')
  await supabase.rpc('check_product_phase')
  
  // V6 refresh
  const { data: tenants } = await supabase.from('tenants').select('id')
  for (const tenant of tenants ?? []) {
    await supabase.rpc('compute_conversation_score', { p_tenant_id: tenant.id })
    await supabase.rpc('compute_expected_revenue', { p_tenant_id: tenant.id })
    await supabase.rpc('compute_campaign_expected_revenue', { p_tenant_id: tenant.id })
    await supabase.rpc('compute_conversion_delay', { p_tenant_id: tenant.id })
  }

  return new Response(JSON.stringify({ status: 'V6 refreshed' }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
