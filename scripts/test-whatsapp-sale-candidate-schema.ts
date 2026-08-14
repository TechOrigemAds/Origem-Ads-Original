import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Check = {
  name: string;
  ok: boolean;
  detail?: string;
};

const checks: Check[] = [];

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function runSql(sql: string): string {
  const tempDir = mkdtempSync(join(tmpdir(), "w2c2-candidate-schema-"));
  const queryPath = join(tempDir, "query.sql");

  try {
    writeFileSync(queryPath, sql, "utf8");

    const quotedPath = `"${queryPath.replace(/"/g, '\\"')}"`;
    return execSync(`npx supabase db query --local --file ${quotedPath}`, {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 60_000,
    });
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

function checkLocalSupabaseAvailable(): boolean {
  try {
    const output = execSync("npx supabase status", {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 45_000,
    });
    addCheck("local_supabase_status", true, output.trim().split(/\r?\n/)[0]);
    return true;
  } catch (error) {
    const detail =
      error instanceof Error && "stderr" in error
        ? String((error as { stderr?: Buffer | string }).stderr ?? error.message).trim()
        : error instanceof Error
          ? error.message
          : String(error);

    addCheck("local_supabase_status", false, detail.split(/\r?\n/)[0]);
    return false;
  }
}

function runCheck(name: string, sql: string) {
  try {
    const output = runSql(sql);
    addCheck(name, true, output.trim().split(/\r?\n/).slice(-1)[0]);
    return output;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    addCheck(name, false, message);
    return "";
  }
}

const catalogColumnsSql = `
select
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'whatsapp_sale_candidates'
order by ordinal_position;
`;

const catalogConstraintsSql = `
select
  c.conname,
  c.contype,
  pg_get_constraintdef(c.oid) as definition
from pg_constraint c
join pg_class t on t.oid = c.conrelid
join pg_namespace n on n.oid = t.relnamespace
where n.nspname = 'public'
  and t.relname = 'whatsapp_sale_candidates'
order by c.conname;
`;

const catalogIndexesSql = `
select
  indexname,
  indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'whatsapp_sale_candidates'
order by indexname;
`;

const catalogRlsSql = `
select
  relrowsecurity,
  relforcerowsecurity
from pg_class
where oid = 'public.whatsapp_sale_candidates'::regclass;
`;

const catalogGrantsSql = `
select
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'whatsapp_sale_candidates'
order by grantee, privilege_type;
`;

const contractAssertSql = `
do $$
declare
  v_columns text[];
  v_forbidden text[];
  v_authenticated_writes int;
  v_anon_writes int;
  v_public_writes int;
  v_service_role_privs int;
  v_has_unique boolean;
  v_has_status_check boolean;
  v_has_rls boolean;
  v_has_force_rls boolean;
begin
  select array_agg(column_name order by ordinal_position)
  into v_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'whatsapp_sale_candidates';

  if v_columns is null then
    raise exception 'whatsapp_sale_candidates table not found';
  end if;

  if v_columns <> array[
    'id',
    'tenant_id',
    'mapping_id',
    'sales_source_id',
    'provider_message_id',
    'inbound_event_id',
    'candidate_status',
    'decision_code',
    'evidence_level',
    'created_at',
    'updated_at'
  ] then
    raise exception 'unexpected columns: %', v_columns;
  end if;

  select array_agg(column_name order by column_name)
  into v_forbidden
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'whatsapp_sale_candidates'
    and column_name in (
      'idempotency_key',
      'revenue',
      'order_id',
      'attribution_id',
      'radar_id',
      'raw_payload',
      'message_text',
      'phone',
      'phone_number',
      'customer_phone',
      'amount',
      'sale_value',
      'tracking_id',
      'short_ref',
      'confirmed_at'
    );

  if v_forbidden is not null then
    raise exception 'forbidden columns present: %', v_forbidden;
  end if;

  select exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'whatsapp_sale_candidates'
      and c.contype = 'u'
      and pg_get_constraintdef(c.oid) = 'UNIQUE (tenant_id, mapping_id, provider_message_id)'
  ) into v_has_unique;

  if not v_has_unique then
    raise exception 'missing tenant/mapping/provider unique constraint';
  end if;

  select exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'whatsapp_sale_candidates'
      and c.conname = 'whatsapp_sale_candidates_candidate_status_check'
      and pg_get_constraintdef(c.oid) like '%candidate_created%'
      and pg_get_constraintdef(c.oid) not like '%confirmed%'
      and pg_get_constraintdef(c.oid) not like '%promoted%'
  ) into v_has_status_check;

  if not v_has_status_check then
    raise exception 'candidate status check missing or unsafe';
  end if;

  select relrowsecurity, relforcerowsecurity
  into v_has_rls, v_has_force_rls
  from pg_class
  where oid = 'public.whatsapp_sale_candidates'::regclass;

  if not v_has_rls then
    raise exception 'RLS is not enabled';
  end if;

  if not v_has_force_rls then
    raise exception 'force RLS is not enabled';
  end if;

  select count(*) into v_authenticated_writes
  from information_schema.role_table_grants
  where table_schema = 'public'
    and table_name = 'whatsapp_sale_candidates'
    and grantee = 'authenticated'
    and privilege_type in ('INSERT', 'UPDATE', 'DELETE');

  select count(*) into v_anon_writes
  from information_schema.role_table_grants
  where table_schema = 'public'
    and table_name = 'whatsapp_sale_candidates'
    and grantee = 'anon'
    and privilege_type in ('INSERT', 'UPDATE', 'DELETE');

  select count(*) into v_public_writes
  from information_schema.role_table_grants
  where table_schema = 'public'
    and table_name = 'whatsapp_sale_candidates'
    and grantee = 'PUBLIC'
    and privilege_type in ('INSERT', 'UPDATE', 'DELETE');

  select count(*) into v_service_role_privs
  from information_schema.role_table_grants
  where table_schema = 'public'
    and table_name = 'whatsapp_sale_candidates'
    and grantee = 'service_role'
    and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE');

  if v_authenticated_writes <> 0 or v_anon_writes <> 0 or v_public_writes <> 0 then
    raise exception 'public/anon/authenticated write grant detected';
  end if;

  if v_service_role_privs <> 4 then
    raise exception 'service_role privilege set incomplete: %', v_service_role_privs;
  end if;
end;
$$;
`;

const fixtureAssertSql = `
do $$
declare
  v_tenant_a uuid := '00000000-0000-4000-8000-00000000c201';
  v_tenant_b uuid := '00000000-0000-4000-8000-00000000c202';
  v_source_a uuid := '00000000-0000-4000-8000-00000000c211';
  v_source_b uuid := '00000000-0000-4000-8000-00000000c212';
  v_mapping_a uuid := '00000000-0000-4000-8000-00000000c221';
  v_mapping_b uuid := '00000000-0000-4000-8000-00000000c222';
  v_inbound_a uuid := '00000000-0000-4000-8000-00000000c231';
  v_order_before int;
  v_order_after int;
  v_tracking_sale_before int;
  v_tracking_sale_after int;
  v_attribution_before int;
  v_attribution_after int;
  v_candidate_count int;
begin
  delete from public.whatsapp_sale_candidates where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.whatsapp_inbound_events where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.whatsapp_phone_number_mappings where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.sales_sources where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.tenants where id in (v_tenant_a, v_tenant_b);

  insert into public.tenants (id, name)
  values
    (v_tenant_a, 'W2C2 Candidate Smoke A'),
    (v_tenant_b, 'W2C2 Candidate Smoke B');

  insert into public.sales_sources (
    id,
    tenant_id,
    source_type,
    provider,
    name,
    status,
    health_status,
    auth_type,
    token_lookup_key,
    secret_hash
  )
  values
    (
      v_source_a,
      v_tenant_a,
      'custom',
      'whatsapp_assistant',
      'W2C2 WhatsApp Source A',
      'active',
      'healthy',
      'hmac_header',
      'w2c2_candidate_a',
      repeat('a', 64)
    ),
    (
      v_source_b,
      v_tenant_b,
      'custom',
      'whatsapp_assistant',
      'W2C2 WhatsApp Source B',
      'active',
      'healthy',
      'hmac_header',
      'w2c2_candidate_b',
      repeat('b', 64)
    );

  insert into public.whatsapp_phone_number_mappings (
    id,
    tenant_id,
    sales_source_id,
    phone_number_id,
    business_account_id,
    status
  )
  values
    (v_mapping_a, v_tenant_a, v_source_a, 'w2c2_phone_a', 'w2c2_waba_a', 'active'),
    (v_mapping_b, v_tenant_b, v_source_b, 'w2c2_phone_b', 'w2c2_waba_b', 'active');

  insert into public.whatsapp_inbound_events (
    id,
    tenant_id,
    sales_source_id,
    mapping_id,
    phone_number_id,
    business_account_id,
    provider_message_id,
    message_type
  )
  values (
    v_inbound_a,
    v_tenant_a,
    v_source_a,
    v_mapping_a,
    'w2c2_phone_a',
    'w2c2_waba_a',
    'wamid.w2c2.with-inbound',
    'text'
  );

  select count(*) into v_order_before
  from public.orders
  where tenant_id in (v_tenant_a, v_tenant_b);

  select count(*) into v_tracking_sale_before
  from public.tracking_events
  where tenant_id in (v_tenant_a, v_tenant_b)
    and event_type = 'sale';

  select count(*) into v_attribution_before
  from public.attribution_results
  where tenant_id in (v_tenant_a, v_tenant_b);

  insert into public.whatsapp_sale_candidates (
    tenant_id,
    mapping_id,
    sales_source_id,
    provider_message_id,
    inbound_event_id,
    candidate_status,
    decision_code,
    evidence_level
  )
  values (
    v_tenant_a,
    v_mapping_a,
    v_source_a,
    'wamid.w2c2.null-inbound',
    null,
    'candidate_created',
    'candidate_created_structured',
    'structured'
  );

  begin
    insert into public.whatsapp_sale_candidates (
      tenant_id,
      mapping_id,
      sales_source_id,
      provider_message_id,
      inbound_event_id,
      candidate_status,
      decision_code,
      evidence_level
    )
    values (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.null-inbound',
      null,
      'candidate_duplicate',
      'candidate_duplicate_provider_message',
      'blocked'
    );
    raise exception 'duplicate idempotency insert unexpectedly succeeded';
  exception
    when unique_violation then
      null;
  end;

  insert into public.whatsapp_sale_candidates (
    tenant_id,
    mapping_id,
    sales_source_id,
    provider_message_id,
    inbound_event_id,
    candidate_status,
    decision_code,
    evidence_level
  )
  values
    (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.with-inbound',
      v_inbound_a,
      'candidate_review_required',
      'candidate_review_required_ambiguous_text',
      'weak'
    ),
    (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.rejected',
      null,
      'candidate_rejected',
      'candidate_missing_provider_message_id',
      'none'
    ),
    (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.blocked',
      null,
      'candidate_blocked',
      'candidate_public_tenant_payload_blocked',
      'blocked'
    ),
    (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.duplicate-logical',
      null,
      'candidate_duplicate',
      'candidate_duplicate_provider_message',
      'blocked'
    );

  begin
    insert into public.whatsapp_sale_candidates (
      tenant_id,
      mapping_id,
      sales_source_id,
      provider_message_id,
      candidate_status,
      decision_code,
      evidence_level
    )
    values (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.confirmed',
      'confirmed',
      'candidate_created_structured',
      'structured'
    );
    raise exception 'confirmed status unexpectedly succeeded';
  exception
    when check_violation then
      null;
  end;

  begin
    insert into public.whatsapp_sale_candidates (
      tenant_id,
      mapping_id,
      sales_source_id,
      provider_message_id,
      candidate_status,
      decision_code,
      evidence_level
    )
    values (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.sale-confirmed',
      'sale_confirmed',
      'candidate_created_structured',
      'structured'
    );
    raise exception 'sale_confirmed status unexpectedly succeeded';
  exception
    when check_violation then
      null;
  end;

  begin
    insert into public.whatsapp_sale_candidates (
      tenant_id,
      mapping_id,
      sales_source_id,
      provider_message_id,
      candidate_status,
      decision_code,
      evidence_level
    )
    values (
      v_tenant_a,
      v_mapping_a,
      v_source_a,
      'wamid.w2c2.promoted',
      'promoted',
      'candidate_created_structured',
      'structured'
    );
    raise exception 'promoted status unexpectedly succeeded';
  exception
    when check_violation then
      null;
  end;

  begin
    insert into public.whatsapp_sale_candidates (
      tenant_id,
      mapping_id,
      sales_source_id,
      provider_message_id,
      candidate_status,
      decision_code,
      evidence_level
    )
    values (
      v_tenant_a,
      v_mapping_b,
      v_source_b,
      'wamid.w2c2.cross-tenant',
      'candidate_created',
      'candidate_created_structured',
      'structured'
    );
    raise exception 'cross-tenant candidate unexpectedly succeeded';
  exception
    when check_violation then
      null;
  end;

  begin
    insert into public.whatsapp_sale_candidates (
      tenant_id,
      mapping_id,
      sales_source_id,
      provider_message_id,
      inbound_event_id,
      candidate_status,
      decision_code,
      evidence_level
    )
    values (
      v_tenant_b,
      v_mapping_b,
      v_source_b,
      'wamid.w2c2.with-inbound',
      v_inbound_a,
      'candidate_created',
      'candidate_created_structured',
      'structured'
    );
    raise exception 'cross-tenant inbound reference unexpectedly succeeded';
  exception
    when check_violation then
      null;
  end;

  select count(*) into v_candidate_count
  from public.whatsapp_sale_candidates
  where tenant_id = v_tenant_a;

  if v_candidate_count <> 5 then
    raise exception 'expected 5 candidate rows after controlled inserts, got %', v_candidate_count;
  end if;

  select count(*) into v_order_after
  from public.orders
  where tenant_id in (v_tenant_a, v_tenant_b);

  select count(*) into v_tracking_sale_after
  from public.tracking_events
  where tenant_id in (v_tenant_a, v_tenant_b)
    and event_type = 'sale';

  select count(*) into v_attribution_after
  from public.attribution_results
  where tenant_id in (v_tenant_a, v_tenant_b);

  if v_order_after <> v_order_before then
    raise exception 'orders delta detected: before %, after %', v_order_before, v_order_after;
  end if;

  if v_tracking_sale_after <> v_tracking_sale_before then
    raise exception 'tracking_events sale delta detected: before %, after %', v_tracking_sale_before, v_tracking_sale_after;
  end if;

  if v_attribution_after <> v_attribution_before then
    raise exception 'attribution_results delta detected: before %, after %', v_attribution_before, v_attribution_after;
  end if;

  delete from public.whatsapp_sale_candidates where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.whatsapp_inbound_events where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.whatsapp_phone_number_mappings where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.sales_sources where tenant_id in (v_tenant_a, v_tenant_b);
  delete from public.tenants where id in (v_tenant_a, v_tenant_b);
end;
$$;
`;

if (checkLocalSupabaseAvailable()) {
  console.log("CATALOG columns");
  runCheck("catalog_columns_query", catalogColumnsSql);

  console.log("CATALOG constraints");
  runCheck("catalog_constraints_query", catalogConstraintsSql);

  console.log("CATALOG indexes");
  runCheck("catalog_indexes_query", catalogIndexesSql);

  console.log("CATALOG rls");
  runCheck("catalog_rls_query", catalogRlsSql);

  console.log("CATALOG grants");
  runCheck("catalog_grants_query", catalogGrantsSql);

  runCheck("schema_contract_assertions", contractAssertSql);
  runCheck("schema_fixture_idempotency_tenant_downstream_assertions", fixtureAssertSql);
}

const failed = checks.filter((check) => !check.ok);

console.log(`TOTAL PASS ${checks.length - failed.length}`);
console.log(`TOTAL FAIL ${failed.length}`);

if (failed.length > 0) {
  console.error("BLOCKERS");
  for (const check of failed) {
    console.error(`- ${check.name}${check.detail ? `: ${check.detail}` : ""}`);
  }
  console.error("ESTADO FINAL FAIL");
  process.exit(1);
}

console.log("BLOCKERS none");
console.log("ESTADO FINAL PASS");
